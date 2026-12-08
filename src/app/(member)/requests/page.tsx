import Link from "next/link";
import { requireMember } from "@/lib/session";
import { memberRequests } from "@/lib/requests";
import { formatDims, purposeLabel } from "@/lib/requestRules";
import { StatusPill } from "@/components/requests/StatusPill";

export const metadata = { title: "My requests" };

const NEXT_STEP: Record<string, string> = {
  submitted: "Waiting for the committee to look at it.",
  review: "The committee is talking it through.",
  changes: "The committee asked for a change. Open it to reply or update the file.",
  approved: "Check in at Wednesday's or Thursday's session and it joins the queue.",
};

export default async function MyRequestsPage() {
  const { member } = await requireMember();
  const list = await memberRequests(member.id);
  return (
    <div className="wrap page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="stack" style={{ gap: 6 }}>
          <h1>My requests</h1>
          <p className="lead">Each request, where it is, and what the committee said.</p>
        </div>
        <Link href="/requests/new" className="btn">New request</Link>
      </div>
      <section className="card">
        <ul className="list">
          {list.map((r) => (
            <li key={r.id} className="stack" style={{ gap: 4 }}>
              <div className="row" style={{ gap: 10 }}>
                <Link href={`/requests/${r.id}`} style={{ fontWeight: 600 }}>{r.title}</Link>
                <StatusPill status={r.status} />
              </div>
              <div className="small muted">
                {purposeLabel(r.purpose)}
                {r.dims ? ` · ${formatDims(r.dims)}` : ""}
                {r.materialLabel ? ` · ${r.materialLabel}` : ""}
              </div>
              {r.reason && (r.status === "changes" || r.status === "declined") ? <div className="small">&ldquo;{r.reason}&rdquo;</div> : null}
              {NEXT_STEP[r.status] ? <div className="small">{NEXT_STEP[r.status]}</div> : null}
            </li>
          ))}
          {list.length === 0 ? (
            <li className="muted">
              No requests yet. <Link href="/requests/new">Start one</Link>: bring something broken, or a project you are working on.
            </li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}
