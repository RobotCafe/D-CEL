// The printer bridge: a small computer at the space polls each printer's
// Moonraker API and its Shelly plug, and posts a signed status report here.
// These are the pure parts: reading a report, converting filament length to
// grams, kWh from plug readings, and whether the bridge is online.

export const PRINTER_STATES = ["standby", "printing", "paused", "complete", "cancelled", "error", "offline", "unknown"] as const;
export type PrinterState = (typeof PRINTER_STATES)[number];

export interface PrinterReport {
  printerId: string;
  state: PrinterState;
  progress: number | null; // 0 to 1
  timeLeftSec: number | null;
  fileName: string | null;
  temps: { nozzle: number | null; bed: number | null; chamber: number | null };
  plug: { watts: number | null; totalKwh: number | null } | null;
  lastJob: { fileName: string | null; status: string | null; endedAt: number | null; filamentMm: number | null; printSec: number | null } | null;
  message: string | null;
}

export interface BridgeReport {
  bridgeId: string;
  version: string | null;
  printers: PrinterReport[];
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const text = (v: unknown, max = 200): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Moonraker's print_stats states, plus "offline" when the bridge cannot reach the printer. */
export function printerState(v: unknown): PrinterState {
  const s = typeof v === "string" ? v.toLowerCase() : "";
  return (PRINTER_STATES as readonly string[]).includes(s) ? (s as PrinterState) : "unknown";
}

/** Checks a bridge report. Anything malformed is dropped rather than guessed. */
export function parseBridgeReport(body: unknown): BridgeReport | null {
  const b = obj(body);
  const bridgeId = text(b.bridgeId, 64);
  if (!bridgeId || !ID.test(bridgeId) || !Array.isArray(b.printers) || b.printers.length > 20) return null;
  const printers: PrinterReport[] = [];
  for (const raw of b.printers) {
    const p = obj(raw);
    const printerId = text(p.printerId, 64);
    if (!printerId || !ID.test(printerId)) continue;
    const t = obj(p.temps);
    const plug = p.plug ? obj(p.plug) : null;
    const lj = p.lastJob ? obj(p.lastJob) : null;
    printers.push({
      printerId,
      state: printerState(p.state),
      progress: num(p.progress, 0, 1),
      timeLeftSec: num(p.timeLeftSec, 0, 60 * 60 * 24 * 14),
      fileName: text(p.fileName),
      temps: { nozzle: num(t.nozzle, -50, 500), bed: num(t.bed, -50, 200), chamber: num(t.chamber, -50, 120) },
      plug: plug ? { watts: num(plug.watts, 0, 5000), totalKwh: num(plug.totalKwh, 0, 1e7) } : null,
      lastJob: lj
        ? { fileName: text(lj.fileName), status: text(lj.status, 40), endedAt: num(lj.endedAt, 0, 1e11), filamentMm: num(lj.filamentMm, 0, 1e7), printSec: num(lj.printSec, 0, 1e7) }
        : null,
      message: text(p.message, 300),
    });
  }
  return { bridgeId, version: text(b.version, 40), printers };
}

/** Grams of filament from its length (Moonraker reports millimetres). */
export function filamentGrams(lengthMm: number, diameterMm: number, densityGcm3: number): number | null {
  if (!(lengthMm >= 0) || !(diameterMm > 0) || !(densityGcm3 > 0)) return null;
  const r = diameterMm / 2;
  const cm3 = (Math.PI * r * r * lengthMm) / 1000;
  return Math.round(cm3 * densityGcm3 * 10) / 10;
}

/** kWh used between two cumulative plug readings; null if they do not make sense. */
export function kWhBetween(startKwh: number | null | undefined, endKwh: number | null | undefined): number | null {
  if (typeof startKwh !== "number" || typeof endKwh !== "number") return null;
  const d = endKwh - startKwh;
  // A negative difference means the plug was reset or replaced mid-print.
  return d >= 0 && d < 100 ? Math.round(d * 1000) / 1000 : null;
}

/** True when the printer's and the operator's grams differ by more than the allowed share. */
export function gramsDiffer(operatorGrams: number, printerGrams: number, allowedShare = 0.2): boolean {
  const base = Math.max(operatorGrams, printerGrams, 1);
  return Math.abs(operatorGrams - printerGrams) / base > allowedShare;
}

export type BridgeHealth = "online" | "late" | "offline" | "never";

/** Online if heard from within two minutes, late within ten, then offline. */
export function bridgeHealth(lastSeenMs: number | null, nowMs: number): BridgeHealth {
  if (lastSeenMs === null) return "never";
  const age = (nowMs - lastSeenMs) / 1000;
  return age <= 120 ? "online" : age <= 600 ? "late" : "offline";
}

/** A print just ended, for the admin alert. */
export function printEnded(before: PrinterState | null, after: PrinterState): "finished" | "failed" | null {
  if (before !== "printing" && before !== "paused") return null;
  if (after === "complete") return "finished";
  if (after === "error" || after === "cancelled") return "failed";
  return null;
}

const STATE_LABEL: Record<PrinterState, string> = {
  standby: "Idle",
  printing: "Printing",
  paused: "Paused",
  complete: "Finished, waiting to be cleared",
  cancelled: "Stopped",
  error: "Needs attention",
  offline: "Not reachable",
  unknown: "Unknown",
};
export const stateLabel = (s: PrinterState) => STATE_LABEL[s] ?? "Unknown";
