import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { sendMail, siteUrl } from "@/lib/email";
import { adminEmails } from "@/lib/members";
import type { Settings } from "@/lib/settings/definitions";
import type { Actor } from "@/lib/settings/store";
import { allowanceUsed, localDate, type PaymentMethod } from "@/lib/queueRules";

// Jobs: one per print attempt of an approved request. A machine fault makes a
// new free job (a reprint); the request carries the member-facing status.

export type JobStatus = "sliced" | "queued" | "printing" | "done" | "failed" | "cancelled";

export interface Job {
  id: string;
  request: string;
  member: string;
  memberName: string;
  title: string;
  purpose: string;
  approvedAt: number;
  reprint: boolean;
  grams: number;
  hours: number;
  materialId: string | null;
  materialLabel: string;
  quote: number;
  status: JobStatus;
  paid: boolean;
  paymentFlag: "short" | "over" | null;
  printerId: string | null;
  printerName: string | null;
  startedAt: Date | null;
  doneAt: Date | null;
  actualGrams: number | null;
  actualHours: number | null;
  kWh: number | null;
  kWhEstimated: boolean;
  failure: { cause: string; note: string } | null;
  counts: boolean;
  month: string;
  photoId: string | null;
  photoSkipped: boolean;
  createdAt: Date | null;
}

const toDate = (v: unknown) => (v instanceof Timestamp ? v.toDate() : null);

export function jobFromDoc(id: string, d: FirebaseFirestore.DocumentData): Job {
  return {
    id,
    request: d.request,
    member: d.member,
    memberName: d.memberName ?? "",
    title: d.title ?? "",
    purpose: d.purpose ?? "personal",
    approvedAt: typeof d.approvedAt === "number" ? d.approvedAt : 0,
    reprint: !!d.reprint,
    grams: Number(d.grams ?? 0),
    hours: Number(d.hours ?? 0),
    materialId: d.materialId ?? null,
    materialLabel: d.materialLabel ?? "",
    quote: Number(d.quote ?? 0),
    status: d.status,
    paid: !!d.paid,
    paymentFlag: d.paymentFlag ?? null,
    printerId: d.printerId ?? null,
    printerName: d.printerName ?? null,
    startedAt: toDate(d.startedAt),
    doneAt: toDate(d.doneAt),
    actualGrams: d.actualGrams ?? null,
    actualHours: d.actualHours ?? null,
    kWh: d.kWh ?? null,
    kWhEstimated: !!d.kWhEstimated,
    failure: d.failure ?? null,
    counts: d.counts !== false,
    month: d.month ?? "",
    photoId: d.photoId ?? null,
    photoSkipped: !!d.photoSkipped,
    createdAt: toDate(d.createdAt),
  };
}

export const jobsCol = () => db().collection("jobs");

export async function getJob(id: string): Promise<Job | null> {
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return null;
  const snap = await jobsCol().doc(id).get();
  return snap.exists ? jobFromDoc(snap.id, snap.data()!) : null;
}

export async function jobsInStatus(statuses: JobStatus[]): Promise<Job[]> {
  const snap = await jobsCol().where("status", "in", statuses).limit(500).get();
  return snap.docs.map((d) => jobFromDoc(d.id, d.data()));
}

export async function memberJobs(memberId: string): Promise<Job[]> {
  const snap = await jobsCol().where("member", "==", memberId).limit(500).get();
  return snap.docs.map((d) => jobFromDoc(d.id, d.data()));
}

export const ACTIVE_JOB: JobStatus[] = ["sliced", "queued", "printing"];

/** The member's personal allowance this month: limits from settings, used, left. */
export function allowance(jobs: Job[], s: Settings, today = localDate(new Date())) {
  const month = today.slice(0, 7);
  const used = allowanceUsed(
    jobs
      .filter((j) => j.status !== "cancelled")
      .map((j) => ({ purpose: j.purpose, month: j.month, grams: j.actualGrams ?? j.grams, hours: j.actualHours ?? j.hours, counts: j.counts })),
    month,
  );
  const gramsLimit = typeof s.monthlyAllowanceGrams === "number" ? s.monthlyAllowanceGrams : null;
  const hoursLimit = typeof s.monthlyAllowanceHours === "number" ? s.monthlyAllowanceHours : null;
  return {
    used,
    gramsLimit,
    hoursLimit,
    gramsLeft: gramsLimit === null ? null : Math.max(0, gramsLimit - used.grams),
    hoursLeft: hoursLimit === null ? null : Math.max(0, hoursLimit - used.hours),
    activeJobs: jobs.filter((j) => ACTIVE_JOB.includes(j.status)).length,
    activeLimit: typeof s.activeJobsPerMember === "number" ? s.activeJobsPerMember : null,
  };
}

export async function jobPayments(jobId: string) {
  const snap = await db().collection("payments").where("job", "==", jobId).get();
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as { method: PaymentMethod; received: number; quote: number; note: string | null; zeffyPaymentId: string | null; recordedByName: string }), at: toDate(d.data().at) }))
    .sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));
}

/** Logs a failure, no-show, pickup or release in the events collection. */
export function logEvent(
  tx: FirebaseFirestore.Transaction | null,
  e: { job: string | null; request: string; type: "failure" | "no-show" | "pickup" | "release"; responsible?: string | null; effect?: string | null; note?: string | null },
  actor: Actor,
) {
  const ref = db().collection("events").doc();
  const data = { ...e, responsible: e.responsible ?? null, effect: e.effect ?? null, note: e.note ?? null, by: actor.uid, byName: actor.name, at: FieldValue.serverTimestamp() };
  if (tx) tx.create(ref, data);
  else return ref.set(data);
}

// ---------------------------------------------------------------------------
// Stock

export async function lowStockRecipients(s: Settings): Promise<string[]> {
  const listed = Array.isArray(s.lowStockRecipients) ? s.lowStockRecipients.filter((e) => e.includes("@")) : [];
  return listed.length ? listed : adminEmails();
}

/**
 * Changes a material's stock by `delta` grams (negative when used), records a
 * stockEvent and, when used, takes it off the oldest open spool. Sends the
 * low-stock email once when stock first crosses the threshold.
 */
export async function changeStock(
  materialId: string,
  delta: number,
  kind: "used" | "added" | "adjusted",
  actor: Actor,
  s: Settings,
  job: string | null = null,
  note: string | null = null,
) {
  const ref = db().collection("materials").doc(materialId);
  const crossed = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const m = snap.data()!;
    const spools = kind === "used" ? await tx.get(db().collection("spools").where("material", "==", materialId).where("finished", "==", false)) : null;
    const before = Number(m.gramsRemaining ?? 0);
    const after = Math.max(0, Math.round((before + delta) * 10) / 10);
    const threshold = typeof m.lowStockThresholdGrams === "number" ? m.lowStockThresholdGrams : null;
    const isLow = threshold !== null && after <= threshold;
    const alert = isLow && !m.lowAlertSentAt;
    tx.update(ref, {
      gramsRemaining: after,
      updatedAt: FieldValue.serverTimestamp(),
      ...(alert ? { lowAlertSentAt: FieldValue.serverTimestamp() } : {}),
      ...(!isLow ? { lowAlertSentAt: null } : {}),
    });
    if (spools) {
      let left = -delta;
      const open = spools.docs.sort((a, b) => (a.data().receivedAt?.toMillis?.() ?? 0) - (b.data().receivedAt?.toMillis?.() ?? 0));
      for (const sp of open) {
        if (left <= 0) break;
        const rem = Number(sp.data().remainingGrams ?? 0);
        const take = Math.min(rem, left);
        left -= take;
        tx.update(sp.ref, { remainingGrams: Math.round((rem - take) * 10) / 10, finished: rem - take <= 0 });
      }
    }
    tx.create(db().collection("stockEvents").doc(), {
      material: materialId,
      materialLabel: [m.type, m.colour].filter(Boolean).join(", "),
      change: delta,
      kind,
      job,
      note,
      after,
      lowAlertSent: alert,
      by: actor.uid,
      byName: actor.name,
      at: FieldValue.serverTimestamp(),
    });
    return alert ? { label: [m.type, m.colour].filter(Boolean).join(", "), after, threshold } : null;
  });
  if (crossed) await sendLowStock([crossed], s, false);
}

export async function sendLowStock(items: { label: string; after: number; threshold: number | null }[], s: Settings, reminder: boolean) {
  const to = await lowStockRecipients(s);
  if (!to.length || !items.length) return;
  try {
    await sendMail({
      to,
      subject: `${reminder ? "Reminder: " : ""}Filament running low: ${items.map((i) => i.label).join(", ")}`,
      paragraphs: [
        "Please restock:",
        ...items.map((i) => `${i.label}: ${Math.round(i.after)} g left (alert below ${i.threshold ?? "?"} g).`),
        "When new spools arrive, add them on the Stock page. This reminder repeats until stock is added.",
        `${siteUrl()}/operator/stock`,
      ],
    });
  } catch (err) {
    console.error("Low-stock email failed", err);
  }
}

// ---------------------------------------------------------------------------
// Member emails about their print

async function memberContact(memberId: string) {
  const d = (await db().collection("members").doc(memberId).get()).data();
  if (!d || d.deleted || !d.email) return null;
  return { email: d.email as string, name: (d.name ?? "").split(" ")[0] || "there" };
}

export async function emailMember(memberId: string, subject: string, lines: string[], requestId: string, s: Settings) {
  const m = await memberContact(memberId);
  if (!m) return;
  try {
    await sendMail({ to: m.email, subject, paragraphs: [`Hello ${m.name},`, ...lines, `${siteUrl()}/requests/${requestId}`, String(s.siteName)] });
  } catch (err) {
    console.error("Member email failed", err);
  }
}
