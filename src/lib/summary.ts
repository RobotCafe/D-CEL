import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { localDate } from "@/lib/queueRules";
import { listPhotos } from "@/lib/photos";
import { impactTotals, inRange, type ImpactJob, type ImpactPayment, type ImpactTotals } from "@/lib/impactRules";
import type { Settings } from "@/lib/settings/definitions";

// The public totals live in one document, summary/public, written by the daily
// task and after each finished or failed print. Public pages read only that
// document, so visitors never touch member records.

const numOrNull = (v: unknown) => (typeof v === "number" ? v : null);
export const ratesOf = (s: Settings) => ({ ratePerGram: numOrNull(s.ratePerGram), ratePerHour: numOrNull(s.ratePerHour), recoveryLineAmount: numOrNull(s.recoveryLineAmount) });
const dayOf = (t: unknown) => (t instanceof Timestamp ? localDate(t.toDate()) : null);

/** Everything the totals and reports need, with no names: jobs with program and age group, payments, repairs. */
export async function loadImpactData(from: string | null = null, to: string | null = null) {
  const [jobsSnap, paymentsSnap, requestsSnap] = await Promise.all([
    db().collection("jobs").where("status", "in", ["done", "failed"]).get(),
    db().collection("payments").get(),
    db().collection("requests").where("purpose", "==", "repair").get(),
  ]);
  const memberIds = [...new Set(jobsSnap.docs.map((d) => d.data().member as string).filter(Boolean))];
  const requestIds = [...new Set(jobsSnap.docs.map((d) => d.data().request as string).filter(Boolean))];
  const [members, requests] = await Promise.all([
    memberIds.length ? db().getAll(...memberIds.map((id) => db().collection("members").doc(id))) : [],
    requestIds.length ? db().getAll(...requestIds.map((id) => db().collection("requests").doc(id))) : [],
  ]);
  const ageOf = new Map(members.map((m) => [m.id, (m.data()?.ageGroup as string) ?? null]));
  const programOf = new Map(requests.map((r) => [r.id, (r.data()?.programId as string) ?? null]));

  const jobs: ImpactJob[] = jobsSnap.docs
    .map((d) => {
      const j = d.data();
      return {
        status: j.status,
        purpose: j.purpose ?? "personal",
        grams: typeof j.actualGrams === "number" ? j.actualGrams : null,
        hours: typeof j.actualHours === "number" ? j.actualHours : null,
        kWh: typeof j.kWh === "number" ? j.kWh : null,
        kWhEstimated: !!j.kWhEstimated,
        date: dayOf(j.doneAt) ?? dayOf(j.failedAt),
        programId: programOf.get(j.request) ?? null,
        ageGroup: ageOf.get(j.member) ?? null,
      };
    })
    .filter((j) => inRange(j.date, from, to));
  const payments: ImpactPayment[] = paymentsSnap.docs
    .map((d) => ({ method: String(d.data().method), received: Number(d.data().received ?? 0), date: (d.data().date as string) ?? null }))
    .filter((p) => inRange(p.date, from, to));
  const confirmedRepairs = requestsSnap.docs.filter((d) => {
    const r = d.data();
    return r.repairConfirmed && ["ready", "collected", "released"].includes(r.status) && inRange(dayOf(r.repairConfirmed.at) ?? r.readyDate ?? null, from, to);
  }).length;
  return { jobs, payments, confirmedRepairs };
}

export interface PublicSummary extends ImpactTotals {
  since: string | null;
  repairPhotos: { small: string; title: string }[];
  updatedAt: Date | null;
}

/** Recomputes the public totals and stores them in summary/public. */
export async function writeSummary(): Promise<ImpactTotals> {
  const [s, data, photos] = await Promise.all([getSettings(), loadImpactData(), listPhotos(true)]);
  const totals = impactTotals(data.jobs, data.payments, data.confirmedRepairs, ratesOf(s));
  const since = data.jobs.map((j) => j.date).filter(Boolean).sort()[0] ?? null;
  const repairPhotos = photos
    .filter((p) => p.stats.purpose === "repair")
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, 4)
    .map((p) => ({ small: p.small, title: p.title }));
  await db().doc("summary/public").set({ ...totals, since, repairPhotos, updatedAt: FieldValue.serverTimestamp() });
  return totals;
}



export async function readSummary(): Promise<PublicSummary | null> {
  const snap = await db().doc("summary/public").get();
  if (!snap.exists) return null;
  const d = snap.data()!;
  return { ...(d as PublicSummary), updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate() : null };
}
