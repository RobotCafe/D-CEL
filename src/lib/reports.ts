import "server-only";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { impactTotals, splitAttendance, splitJobs } from "@/lib/impactRules";
import { loadImpactData, ratesOf } from "@/lib/summary";
import { purposeLabel } from "@/lib/requestRules";

// Funder and board reports: counts and totals by program, age group and purpose
// for a date range. Never names, never incident details (a count only).

export interface ReportRange {
  from: string | null;
  to: string | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function readRange(sp: Record<string, string | string[] | undefined>): ReportRange {
  const v = (k: string) => (typeof sp[k] === "string" && DAY.test(sp[k] as string) ? (sp[k] as string) : null);
  return { from: v("from"), to: v("to") };
}

export async function buildReport(range: ReportRange) {
  const [s, data, programsSnap, sessionsSnap, checkInsSnap, incidentsSnap, photosSnap] = await Promise.all([
    getSettings(),
    loadImpactData(range.from, range.to),
    db().collection("programs").get(),
    db().collection("sessions").get(),
    db().collection("checkIns").get(),
    db().collection("incidents").get(),
    db().collection("photos").get(),
  ]);
  const inRange = (d: string | null | undefined) => !!d && (!range.from || d >= range.from) && (!range.to || d <= range.to);
  const programName = new Map(programsSnap.docs.map((d) => [d.id, String(d.data().title ?? "Program")]));
  const sessions = sessionsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as { id: string; date: string; programId?: string | null; cancelled?: boolean });
  const sessionProgram = new Map(sessions.map((x) => [x.id, x.programId ?? null]));

  const checkIns = checkInsSnap.docs.map((d) => d.data()).filter((c) => inRange(c.date));
  const memberIds = [...new Set(checkIns.map((c) => c.member as string))];
  const members = memberIds.length ? await db().getAll(...memberIds.map((id) => db().collection("members").doc(id))) : [];
  const ageOf = new Map(members.map((m) => [m.id, (m.data()?.ageGroup as string) ?? null]));
  const attendance = checkIns.map((c) => ({ member: c.member as string, programId: c.session ? sessionProgram.get(c.session) ?? null : null, ageGroup: ageOf.get(c.member) ?? null }));

  const heldSessions = sessions.filter((x) => !x.cancelled && inRange(x.date));
  const sessionsByProgram = new Map<string, number>();
  for (const x of heldSessions) sessionsByProgram.set(x.programId ?? "none", (sessionsByProgram.get(x.programId ?? "none") ?? 0) + 1);

  const programLabel = (k: string) => (k === "none" ? "No program" : programName.get(k) ?? "Removed program");
  const ageLabel = (k: string) => (k === "none" ? "Not given" : k);
  return {
    range,
    totals: impactTotals(data.jobs, data.payments, data.confirmedRepairs, ratesOf(s)),
    jobsByProgram: splitJobs(data.jobs, "programId").map((r) => ({ ...r, label: programLabel(r.key) })),
    jobsByAge: splitJobs(data.jobs, "ageGroup").map((r) => ({ ...r, label: ageLabel(r.key) })),
    jobsByPurpose: splitJobs(data.jobs, "purpose").map((r) => ({ ...r, label: purposeLabel(r.key) })),
    attendanceByProgram: splitAttendance(attendance, "programId").map((r) => ({ ...r, label: programLabel(r.key), sessions: sessionsByProgram.get(r.key) ?? 0 })),
    attendanceByAge: splitAttendance(attendance, "ageGroup").map((r) => ({ ...r, label: ageLabel(r.key) })),
    sessionsHeld: heldSessions.length,
    uniquePeople: new Set(attendance.map((a) => a.member)).size,
    incidents: incidentsSnap.docs.filter((d) => inRange(String(d.data().when ?? "").slice(0, 10))).length,
    photos: photosSnap.docs.filter((d) => d.data().visible !== false && inRange(d.data().stats?.date)).length,
  };
}

export type Report = Awaited<ReturnType<typeof buildReport>>;
