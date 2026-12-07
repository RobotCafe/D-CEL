import { db } from "@/lib/firebase/admin";
import { AnswerForm } from "./AnswerForm";

export const metadata = { title: "Data requests" };

function isPast(d: Date) {
  return d.getTime() < Date.now();
}

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });

export default async function DataRequestsPage() {
  const snap = await db().collection("dataRequests").orderBy("receivedAt", "desc").limit(200).get();
  const all = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<Record<string, any> & { id: string }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const open = all.filter((r) => r.status === "open");
  const done = all.filter((r) => r.status !== "open");

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Data requests</h1>
        <p className="lead">
          Members download their data themselves from their profile; each download is logged here. Deletion requests come
          to an admin and must be answered by the date shown. For a minor, the guardian makes the request.
        </p>
      </div>
      <section className="card">
        <h2>Open ({open.length})</h2>
        <ul className="list">
          {open.map((r) => {
            const due = r.dueAt?.toDate() as Date | undefined;
            const late = due && isPast(due);
            return (
              <li key={r.id} className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div><strong>{r.memberName}</strong> <span className="small muted">{r.memberEmail}</span> asked to delete their account</div>
                  <span className={late ? "pill danger" : "pill warn"}>{due ? `${late ? "Overdue since" : "Answer by"} ${fmt.format(due)}` : ""}</span>
                </div>
                <div className="tiny muted">Received {r.receivedAt ? fmt.format(r.receivedAt.toDate()) : ""}{r.isMinor ? " · under 18: confirm the request came from the guardian" : ""}</div>
                <AnswerForm id={r.id} />
              </li>
            );
          })}
          {open.length === 0 ? <li className="muted">Nothing open.</li> : null}
        </ul>
      </section>
      <section className="card">
        <h2>Log</h2>
        <table className="data">
          <thead><tr><th>Received</th><th>Member</th><th>Type</th><th>Outcome</th><th>By</th></tr></thead>
          <tbody>
            {done.map((r) => (
              <tr key={r.id}>
                <td>{r.receivedAt ? fmt.format(r.receivedAt.toDate()) : ""}</td>
                <td>{r.memberName}</td>
                <td>{r.type === "export" ? "Download" : "Deletion"}</td>
                <td>{r.outcome}</td>
                <td>{r.answeredByName ?? r.answeredBy}</td>
              </tr>
            ))}
            {done.length === 0 ? <tr><td colSpan={5} className="muted">No answered requests yet.</td></tr> : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
