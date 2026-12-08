import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { localDate, type BatchSession } from "@/lib/queueRules";

// Sessions: each Wednesday workshop or Thursday open make time (or any other).
// Dates are Denman Island calendar dates (YYYY-MM-DD); times are "HH:MM".

export interface Session {
  id: string;
  date: string;
  start: string;
  end: string;
  type: "workshop" | "open";
  title: string;
  programId: string | null;
  capacity: number | null;
  printersLoading: boolean;
  cancelled: boolean;
  notes: string;
}

export function sessionFromDoc(id: string, d: FirebaseFirestore.DocumentData): Session {
  return {
    id,
    date: d.date,
    start: d.start ?? "16:30",
    end: d.end ?? "19:30",
    type: d.type === "workshop" ? "workshop" : "open",
    title: d.title ?? "",
    programId: d.programId ?? null,
    capacity: typeof d.capacity === "number" ? d.capacity : null,
    printersLoading: d.printersLoading !== false,
    cancelled: !!d.cancelled,
    notes: d.notes ?? "",
  };
}

export function sessionTitle(s: Session) {
  return s.type === "workshop" ? `Workshop${s.title ? `: ${s.title}` : ""}` : s.title || "Open make time";
}

export function sessionHours(s: Session) {
  const m = (t: string) => {
    const [h, mm] = t.split(":").map(Number);
    return h * 60 + (mm || 0);
  };
  return Math.max(0, (m(s.end) - m(s.start)) / 60);
}

const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${suffix}`;
};

export function sessionTimes(s: Session) {
  return `${fmtTime(s.start)} to ${fmtTime(s.end)}`;
}

export function sessionDateLabel(date: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat("en-CA", { ...opts, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** Sessions from a date on (today by default), soonest first. */
export async function upcomingSessions(from = localDate(new Date()), limit = 40): Promise<Session[]> {
  const snap = await db().collection("sessions").where("date", ">=", from).orderBy("date", "asc").limit(limit).get();
  return snap.docs
    .map((d) => sessionFromDoc(d.id, d.data()))
    .filter((s) => !s.cancelled)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}

export async function sessionsOn(date: string): Promise<Session[]> {
  const snap = await db().collection("sessions").where("date", "==", date).get();
  return snap.docs.map((d) => sessionFromDoc(d.id, d.data())).filter((s) => !s.cancelled).sort((a, b) => a.start.localeCompare(b.start));
}

export async function activePrinterCount(): Promise<number> {
  const snap = await db().collection("printers").get();
  return snap.docs.filter((d) => d.data().active !== false).length;
}

/** Upcoming sessions where printers load, with their print-hours, for the queue batches. */
export async function batchSessions(limit = 4): Promise<(BatchSession & { session: Session })[]> {
  const [sessions, printers] = await Promise.all([upcomingSessions(), activePrinterCount()]);
  return sessions
    .filter((s) => s.printersLoading)
    .slice(0, limit)
    .map((s) => ({
      id: s.id,
      label: `${sessionDateLabel(s.date, { weekday: "long" })}'s batch`,
      capacityHours: sessionHours(s) * Math.max(1, printers),
      session: s,
    }));
}

/** Sign-ups (workshops) and RSVPs (open make time) per session. */
export async function signupsFor(sessionIds: string[]) {
  const out = new Map<string, { count: number; members: Set<string> }>();
  for (let i = 0; i < sessionIds.length; i += 30) {
    const chunk = sessionIds.slice(i, i + 30);
    if (!chunk.length) continue;
    const snap = await db().collection("signups").where("session", "in", chunk).get();
    for (const d of snap.docs) {
      const s = d.data();
      const e = out.get(s.session) ?? { count: 0, members: new Set<string>() };
      e.count++;
      e.members.add(s.member);
      out.set(s.session, e);
    }
  }
  return out;
}

export interface CheckIn {
  id: string;
  member: string;
  memberName: string;
  session: string | null;
  date: string;
  at: Date | null;
}

export async function checkInsOn(date: string): Promise<CheckIn[]> {
  const snap = await db().collection("checkIns").where("date", "==", date).get();
  return snap.docs.map((d) => {
    const c = d.data();
    return { id: d.id, member: c.member, memberName: c.memberName, session: c.session ?? null, date: c.date, at: c.at instanceof Timestamp ? c.at.toDate() : null };
  });
}
