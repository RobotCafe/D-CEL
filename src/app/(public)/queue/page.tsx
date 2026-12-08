import { db } from "@/lib/firebase/admin";
import { jobsInStatus } from "@/lib/jobs";
import { requestsInStatus } from "@/lib/requests";
import { purposeLabel } from "@/lib/requestRules";
import { TIME_ZONE, batchJobs, daysBetween, localDate, queueOrder } from "@/lib/queueRules";
import { batchSessions, sessionDateLabel, sessionTimes } from "@/lib/sessions";

export const metadata = { title: "Queue" };

/** When a printer is next free, as words. Outside render so the clock read is explicit. */
function nextFree(ends: Date | null, now: number) {
  if (!ends) return "now";
  return ends.getTime() < now ? "any minute" : timeFmt.format(ends);
}

const timeFmt = new Intl.DateTimeFormat("en-CA", { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE });

// Public: project titles and purposes only, never member names. Times are estimates.
export default async function QueuePage() {
  const nowDate = new Date();
  const now = nowDate.getTime();
  const today = localDate(nowDate);
  const [queuedJobs, printing, ready, printersSnap, sessions] = await Promise.all([
    jobsInStatus(["queued"]),
    jobsInStatus(["printing"]),
    requestsInStatus(["ready"]),
    db().collection("printers").get(),
    batchSessions(4),
  ]);
  const ordered = queueOrder(queuedJobs);
  const { batches, later } = batchJobs(ordered, sessions);
  const next = sessions[0]?.session;
  const printers = printersSnap.docs
    .filter((d) => d.data().active !== false)
    .map((d) => ({ id: d.id, name: String(d.data().name ?? "Printer") }))
    .sort((a, b) => a.name.localeCompare(b.name));
  let n = 0;

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>What is printing</h1>
        <p className="lead">
          Project titles only, never names. Times are estimates.
          {next ? ` Next load-in: ${sessionDateLabel(next.date)}, ${sessionTimes(next).split(" to ")[0]}.` : " No session is scheduled yet."}
        </p>
      </div>

      <div className="grid">
        {printers.map((p) => {
          const job = printing.find((j) => j.printerId === p.id);
          const ends = job?.startedAt ? new Date(job.startedAt.getTime() + job.hours * 3600000) : null;
          return (
            <section key={p.id} className="card" style={{ flex: "1 1 280px" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h2>{p.name}</h2>
                <span className={job ? "pill" : "pill grey"}>{job ? "Printing" : "Idle"}</span>
              </div>
              <div>{job ? job.title : "Ready for the next job"}</div>
              <div className="small muted">
                Estimated next free slot: {nextFree(ends, now)}
              </div>
            </section>
          );
        })}
        {printers.length === 0 ? <p className="muted">Printers are being set up.</p> : null}
      </div>

      {batches.map((b) => (
        <section key={b.session.id} className="card">
          <h2>{b.session.label}</h2>
          <ol className="list" style={{ paddingLeft: 0 }}>
            {b.jobs.map((j) => (
              <li key={j.id} className="row" style={{ justifyContent: "space-between" }}>
                <span>{++n} · {j.title}</span>
                <span className="small muted">{purposeLabel(j.purpose)}{j.reprint ? " · reprint" : ""}</span>
              </li>
            ))}
            {b.jobs.length === 0 ? <li className="muted small">Nothing queued yet.</li> : null}
          </ol>
        </section>
      ))}
      {later.length || (batches.length === 0 && ordered.length) ? (
        <section className="card">
          <h2>Later</h2>
          <ol className="list">
            {(batches.length ? later : ordered).map((j) => (
              <li key={j.id} className="row" style={{ justifyContent: "space-between" }}>
                <span>{++n} · {j.title}</span>
                <span className="small muted">{purposeLabel(j.purpose)}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <p className="small muted">Workshop print time comes first, so a club job can move to the next session. Order is by purpose, then earlier approval.</p>

      <section className="card">
        <h2>Ready to collect</h2>
        <ul className="list">
          {ready.map((r) => {
            const ends = r.holdEnds;
            const days = ends ? daysBetween(today, ends) : null;
            return (
              <li key={r.id} className="row" style={{ justifyContent: "space-between" }}>
                <span>{r.title}</span>
                <span className="small muted">{days === null ? "" : days > 0 ? `hold ends in ${days} day${days === 1 ? "" : "s"}` : "last day to collect"}</span>
              </li>
            );
          })}
          {ready.length === 0 ? <li className="muted small">Nothing waiting.</li> : null}
        </ul>
      </section>
    </div>
  );
}
