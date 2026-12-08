import { db } from "@/lib/firebase/admin";
import { localDate } from "@/lib/queueRules";
import { checkInsOn, sessionDateLabel, sessionTimes, sessionTitle, sessionsOn, signupsFor } from "@/lib/sessions";
import { Kiosk } from "./Kiosk";

export const metadata = { title: "Check-in" };

// Runs on the check-in tablet, signed in as an operator. Members see only names
// that match what they type, never the whole list.
export default async function KioskPage() {
  const today = localDate(new Date());
  const [membersSnap, sessions, checkIns] = await Promise.all([db().collection("members").get(), sessionsOn(today), checkInsOn(today)]);
  const signups = await signupsFor(sessions.map((s) => s.id));
  const done = new Set(checkIns.map((c) => c.member));
  const members = membersSnap.docs
    .map((d) => d.data())
    .map((m, i) => ({ m, id: membersSnap.docs[i].id }))
    .filter(({ m }) => !m.deleted && m.name)
    .map(({ m, id }) => ({ id, name: String(m.name), optOut: !!m.photoOptOut, checkedIn: done.has(id) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const workshop = sessions.find((s) => s.type === "workshop");
  return (
    <div className="wrap page" style={{ maxWidth: 860 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>Welcome. Check in</h1>
        <p className="lead">
          {sessionDateLabel(today)}
          {sessions.length ? ` · ${sessions.map((s) => `${sessionTitle(s)} · ${sessionTimes(s)}`).join(" · ")}` : " · No session scheduled"}
        </p>
      </div>
      <section className="card">
        <Kiosk members={members} />
      </section>
      <p className="small muted">
        Checking in lets your approved print join the queue. Today: {checkIns.length} checked in
        {workshop && workshop.capacity !== null ? ` · ${signups.get(workshop.id)?.count ?? 0} of ${workshop.capacity} workshop spots signed up` : ""}.
      </p>
    </div>
  );
}
