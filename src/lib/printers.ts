import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { sendMail, siteUrl } from "@/lib/email";
import { getSettings } from "@/lib/settings/store";
import { filamentGrams, kWhBetween, printEnded, type BridgeReport, type PrinterReport, type PrinterState } from "@/lib/bridgeRules";

// Live printer status from the bridge. printerStatus/<printer id> holds the
// latest report; bridges/<bridge id> holds the heartbeat. A printing job on
// that printer gets the live progress and the plug reading at the start, so
// finishing it can record measured kWh and, from Moonraker, the filament used.

export interface PrinterStatus {
  printerId: string;
  state: PrinterState;
  progress: number | null;
  timeLeftSec: number | null;
  fileName: string | null;
  temps: PrinterReport["temps"];
  plug: PrinterReport["plug"];
  lastJob: PrinterReport["lastJob"];
  message: string | null;
  bridgeId: string;
  seenAt: Date | null;
}

const statusCol = () => db().collection("printerStatus");
const FRESH_MS = 5 * 60_000;

function statusFromDoc(id: string, d: FirebaseFirestore.DocumentData): PrinterStatus {
  return {
    printerId: id,
    state: d.state ?? "unknown",
    progress: d.progress ?? null,
    timeLeftSec: d.timeLeftSec ?? null,
    fileName: d.fileName ?? null,
    temps: d.temps ?? { nozzle: null, bed: null, chamber: null },
    plug: d.plug ?? null,
    lastJob: d.lastJob ?? null,
    message: d.message ?? null,
    bridgeId: d.bridgeId ?? "",
    seenAt: d.seenAt instanceof Timestamp ? d.seenAt.toDate() : null,
  };
}

export async function printerStatuses(): Promise<Map<string, PrinterStatus>> {
  const snap = await statusCol().get();
  return new Map(snap.docs.map((d) => [d.id, statusFromDoc(d.id, d.data())]));
}

export async function printerStatus(printerId: string): Promise<PrinterStatus | null> {
  const snap = await statusCol().doc(printerId).get();
  return snap.exists ? statusFromDoc(snap.id, snap.data()!) : null;
}

export async function bridges() {
  const snap = await db().collection("bridges").get();
  return snap.docs.map((d) => ({ id: d.id, version: (d.data().version as string) ?? null, lastSeen: d.data().lastSeen instanceof Timestamp ? (d.data().lastSeen as Timestamp).toDate() : null, printers: Number(d.data().printers ?? 0), unknown: (d.data().unknownPrinters as string[]) ?? [] }));
}

const fresh = (s: PrinterStatus | null) => !!s?.seenAt && Date.now() - s.seenAt.getTime() < FRESH_MS;

/** Stores one bridge report. Unknown printer ids are listed on the heartbeat, not stored. */
export async function applyBridgeReport(r: BridgeReport): Promise<{ stored: number; unknown: string[]; alerts: number }> {
  const ids = r.printers.map((p) => p.printerId);
  const printerDocs = ids.length ? await db().getAll(...ids.map((id) => db().collection("printers").doc(id))) : [];
  const known = new Map(printerDocs.filter((d) => d.exists).map((d) => [d.id, d.data()!]));
  const unknown = ids.filter((id) => !known.has(id));
  let alerts = 0;

  for (const p of r.printers) {
    const printer = known.get(p.printerId);
    if (!printer) continue;
    const ref = statusCol().doc(p.printerId);
    const before = await ref.get();
    const prevState = (before.data()?.state as PrinterState | undefined) ?? null;
    await ref.set({ ...p, bridgeId: r.bridgeId, seenAt: FieldValue.serverTimestamp(), ...(prevState !== p.state ? { stateSince: FieldValue.serverTimestamp() } : {}) });

    // Attach live progress to the job printing on this printer.
    const job = (await db().collection("jobs").where("printerId", "==", p.printerId).where("status", "==", "printing").limit(1).get()).docs[0];
    if (job) {
      const d = job.data();
      const update: Record<string, unknown> = {};
      const lastProgress = typeof d.live?.progress === "number" ? d.live.progress : -1;
      if (p.progress === null || Math.abs(p.progress - lastProgress) >= 0.01 || d.live?.state !== p.state) {
        update.live = { state: p.state, progress: p.progress, timeLeftSec: p.timeLeftSec, at: FieldValue.serverTimestamp() };
      }
      if (typeof d.kwhAtStart !== "number" && typeof p.plug?.totalKwh === "number") update.kwhAtStart = p.plug.totalKwh;
      if (Object.keys(update).length) await job.ref.update(update);
    }

    const ended = printEnded(prevState, p.state);
    if (ended) {
      alerts++;
      await raiseAlert(p, String(printer.name ?? "Printer"), ended, job?.data()?.title ?? null);
    }
  }

  await db().collection("bridges").doc(r.bridgeId).set({ lastSeen: FieldValue.serverTimestamp(), version: r.version, printers: r.printers.length - unknown.length, unknownPrinters: unknown });
  return { stored: r.printers.length - unknown.length, unknown, alerts };
}

async function raiseAlert(p: PrinterReport, printerName: string, kind: "finished" | "failed", title: string | null) {
  const text = `${printerName}: print ${kind === "finished" ? "finished" : `stopped (${p.state})`}${title ? ` · ${title}` : ""}`;
  await db().collection("printerAlerts").add({ printerId: p.printerId, printerName, kind, state: p.state, title, message: p.message, at: FieldValue.serverTimestamp(), seen: false });
  const s = await getSettings();
  const to = Array.isArray(s.printerAlertRecipients) ? s.printerAlertRecipients.filter((e) => e.includes("@")) : [];
  if (!to.length) return;
  try {
    await sendMail({
      to,
      subject: text,
      paragraphs: [`${text}.`, kind === "finished" ? "Mark the job done in the operator view when it is off the bed." : "Check the printer, then mark the job failed or restart it.", `${siteUrl()}/operator`],
    });
  } catch (err) {
    console.error("Printer alert email failed", err);
  }
}

/**
 * What the printer and its plug measured for a job that is finishing: kWh from
 * the plug readings, and grams from Moonraker's filament length (only if its
 * last job ended after this job started). Null where nothing reliable exists.
 */
export async function measuredForJob(job: { printerId: string | null; startedAt: Date | null; materialId: string | null }, kwhAtStart: number | null) {
  if (!job.printerId) return { kWh: null, grams: null, printSec: null };
  const st = await printerStatus(job.printerId);
  const kWh = fresh(st) ? kWhBetween(kwhAtStart, st?.plug?.totalKwh) : null;
  let grams: number | null = null;
  let printSec: number | null = null;
  const lj = st?.lastJob;
  const startedSec = job.startedAt ? job.startedAt.getTime() / 1000 : null;
  if (lj?.filamentMm && lj.endedAt && startedSec && lj.endedAt >= startedSec - 60 && job.materialId) {
    const m = (await db().collection("materials").doc(job.materialId).get()).data();
    const dia = Number(m?.diameterMm) || 1.75;
    const den = Number(m?.densityGcm3);
    grams = den > 0 ? filamentGrams(lj.filamentMm, dia, den) : null;
    printSec = lj.printSec;
  }
  return { kWh, grams, printSec };
}
