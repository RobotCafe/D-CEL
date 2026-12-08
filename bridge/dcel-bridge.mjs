#!/usr/bin/env node
// D-CEL printer bridge. Runs on a small always-on computer at the space.
// Polls each printer's Moonraker API and its Shelly plug on the local network,
// and posts a signed status report to the site. Outbound HTTPS only: no ports
// are opened on the school network, and it holds no Firebase credentials.
// It never starts, stops or sends prints.
//
// Usage: node dcel-bridge.mjs /path/to/config.json   (Node 18 or newer)
// Secret: environment variable BRIDGE_SECRET (same value as on the site).

import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const VERSION = "1.0.0";
const configPath = process.argv[2] ?? new URL("./config.json", import.meta.url).pathname;
const config = JSON.parse(readFileSync(configPath, "utf8"));
const secret = process.env.BRIDGE_SECRET ?? "";
if (secret.length < 32) {
  console.error("Set BRIDGE_SECRET (at least 32 characters, the same value as on the site).");
  process.exit(1);
}
const site = String(config.site ?? "https://dcel.denman.app").replace(/\/$/, "");
const pollSeconds = Math.max(2, Number(config.pollSeconds ?? 5));
const sendSeconds = Math.max(10, Number(config.sendSeconds ?? 30));
const PATH = "/api/bridge/status";

async function getJson(url, ms = 4000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json();
}

const round = (n, p = 1) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 10 ** p) / 10 ** p : null);

/** One printer's state from Moonraker (Klipper), plus its plug. */
async function readPrinter(p) {
  const out = { printerId: p.printerId, state: "offline", progress: null, timeLeftSec: null, fileName: null, temps: { nozzle: null, bed: null, chamber: null }, plug: null, lastJob: null, message: null };
  const base = `http://${p.moonraker}`;
  try {
    const objects = ["print_stats", "display_status", "virtual_sdcard", "extruder", "heater_bed", ...(p.chamberObject ? [p.chamberObject] : [])];
    const q = await getJson(`${base}/printer/objects/query?${objects.map(encodeURIComponent).join("&")}`);
    const st = q?.result?.status ?? {};
    const ps = st.print_stats ?? {};
    out.state = String(ps.state ?? "unknown");
    out.fileName = ps.filename || null;
    out.message = ps.message || null;
    const progress = st.display_status?.progress ?? st.virtual_sdcard?.progress ?? null;
    out.progress = typeof progress === "number" ? Math.min(1, Math.max(0, progress)) : null;
    const printed = ps.print_duration;
    if (out.state === "printing" && out.progress > 0.01 && printed > 0) out.timeLeftSec = Math.round(printed / out.progress - printed);
    out.temps = { nozzle: round(st.extruder?.temperature), bed: round(st.heater_bed?.temperature), chamber: p.chamberObject ? round(st[p.chamberObject]?.temperature) : null };
  } catch (err) {
    out.message = `Printer not reachable: ${err.message}`;
  }
  try {
    const h = await getJson(`${base}/server/history/list?limit=1&order=desc`);
    const j = h?.result?.jobs?.[0];
    if (j) out.lastJob = { fileName: j.filename ?? null, status: j.status ?? null, endedAt: j.end_time ?? null, filamentMm: round(j.filament_used, 0), printSec: round(j.print_duration, 0) };
  } catch {
    // History is optional; some firmware turns it off.
  }
  if (p.shellyPlug) {
    try {
      // Shelly Gen2+ (Plug US Gen4): watts now, and cumulative energy in watt-hours.
      const s = await getJson(`http://${p.shellyPlug}/rpc/Switch.GetStatus?id=0`);
      out.plug = { watts: round(s.apower), totalKwh: typeof s.aenergy?.total === "number" ? round(s.aenergy.total / 1000, 4) : null };
    } catch (err) {
      out.plug = null;
      out.message = [out.message, `Plug not reachable: ${err.message}`].filter(Boolean).join(" · ");
    }
  }
  return out;
}

async function send(printers) {
  const body = JSON.stringify({ bridgeId: config.bridgeId ?? "space", version: VERSION, printers });
  const ts = Math.floor(Date.now() / 1000);
  const sig = createHmac("sha256", secret).update(`${ts}.POST.${PATH}.${body}`).digest("hex");
  const res = await fetch(`${site}${PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-dcel-timestamp": String(ts), "x-dcel-signature": `v1=${sig}` },
    body,
    signal: AbortSignal.timeout(10000),
  });
  const answer = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Site answered ${res.status}: ${answer.error ?? ""}`);
  if (answer.unknown?.length) console.warn(`The site does not know these printer ids: ${answer.unknown.join(", ")} (see Admin → Printer status).`);
}

// Poll often, send every sendSeconds, and straight away when a state changes.
let lastSent = 0;
let lastStates = "";
async function tick() {
  const printers = await Promise.all(config.printers.map(readPrinter));
  const states = printers.map((p) => `${p.printerId}:${p.state}`).join(",");
  if (states !== lastStates || Date.now() - lastSent >= sendSeconds * 1000) {
    try {
      await send(printers);
      lastSent = Date.now();
      lastStates = states;
    } catch (err) {
      console.error(new Date().toISOString(), err.message);
    }
  }
}

console.log(`D-CEL bridge ${VERSION}: ${config.printers.length} printer(s), polling every ${pollSeconds}s, reporting to ${site}`);
await tick();
setInterval(() => tick().catch((e) => console.error(e)), pollSeconds * 1000);
