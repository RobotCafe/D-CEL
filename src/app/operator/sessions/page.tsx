import { db } from "@/lib/firebase/admin";
import { localDate } from "@/lib/queueRules";
import { sessionDateLabel, sessionFromDoc, sessionTimes, sessionTitle, signupsFor, type Session } from "@/lib/sessions";
import { ActionForm } from "@/components/ActionForm";
import { addSessions, saveSession } from "../sessionActions";

export const metadata = { title: "Sessions" };

function Fields({ s, programs }: { s?: Session; programs: { id: string; title: string }[] }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 12, alignItems: "end" }}>
      <label className="field">Date<input type="date" name="date" required defaultValue={s?.date} /></label>
      <label className="field">Type
        <select name="type" defaultValue={s?.type ?? "workshop"}>
          <option value="workshop">Workshop</option>
          <option value="open">Open make time</option>
        </select>
      </label>
      <label className="field">Start<input type="text" name="start" required pattern="\d{2}:\d{2}" defaultValue={s?.start ?? "16:30"} /></label>
      <label className="field">End<input type="text" name="end" required pattern="\d{2}:\d{2}" defaultValue={s?.end ?? "19:30"} /></label>
      <label className="field">Title<input type="text" name="title" maxLength={120} defaultValue={s?.title} placeholder="Repair day" /></label>
      <label className="field">Program
        <select name="programId" defaultValue={s?.programId ?? ""}>
          <option value="">None</option>
          {programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </label>
      <label className="field">Spots (workshops)<input type="number" name="capacity" min={0} defaultValue={s?.capacity ?? ""} /></label>
      <label className="field">Note<input type="text" name="notes" maxLength={500} defaultValue={s?.notes} placeholder="Bring something broken." /></label>
      <label className="check light"><input type="checkbox" name="printersLoading" defaultChecked={s ? s.printersLoading : true} /> Printers loading</label>
    </div>
  );
}

export default async function SessionsPage() {
  const today = localDate(new Date());
  const [snap, programsSnap] = await Promise.all([
    db().collection("sessions").where("date", ">=", today).orderBy("date", "asc").limit(60).get(),
    db().collection("programs").get(),
  ]);
  const sessions = snap.docs.map((d) => sessionFromDoc(d.id, d.data())).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const programs = programsSnap.docs.filter((d) => d.data().active !== false).map((d) => ({ id: d.id, title: String(d.data().title ?? "Program") }));
  const signups = await signupsFor(sessions.map((s) => s.id));
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Sessions</h1>
        <p className="lead">Wednesday workshops and Thursday open make time, or any other session. They show on the calendar, and the queue board fills them in batches.</p>
      </div>
      <section className="card">
        <h2>Add sessions</h2>
        <ActionForm action={addSessions} submit="Add">
          <Fields programs={programs} />
          <label className="field" style={{ maxWidth: 220 }}>Repeat weekly for
            <select name="weeks" defaultValue="1">
              {[1, 2, 4, 6, 8, 10, 12, 16].map((n) => <option key={n} value={n}>{n === 1 ? "Just this date" : `${n} weeks`}</option>)}
            </select>
          </label>
        </ActionForm>
      </section>
      <section className="card">
        <h2>Coming up ({sessions.length})</h2>
        <ul className="list">
          {sessions.map((s) => (
            <li key={s.id}>
              <details>
                <summary style={{ cursor: "pointer" }}>
                  <strong>{sessionDateLabel(s.date)}</strong> · {sessionTitle(s)} · {sessionTimes(s)}{" "}
                  <span className="small muted">
                    {s.type === "workshop" ? `${signups.get(s.id)?.count ?? 0}${s.capacity !== null ? ` of ${s.capacity}` : ""} signed up` : `${signups.get(s.id)?.count ?? 0} RSVPs`}
                  </span>{" "}
                  {s.cancelled ? <span className="pill danger">Cancelled</span> : null}
                </summary>
                <div style={{ paddingTop: 12 }}>
                  <ActionForm action={saveSession.bind(null, s.id)} submit="Save" button="btn-outline btn-sm">
                    <Fields s={s} programs={programs} />
                    <label className="check light"><input type="checkbox" name="cancelled" defaultChecked={s.cancelled} /> Cancelled</label>
                  </ActionForm>
                </div>
              </details>
            </li>
          ))}
          {sessions.length === 0 ? <li className="muted">No sessions yet. Add Wednesday&apos;s workshop and Thursday&apos;s open make time above, repeated weekly.</li> : null}
        </ul>
      </section>
    </div>
  );
}
