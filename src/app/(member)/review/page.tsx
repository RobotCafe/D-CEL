import Link from "next/link";
import { requireRole } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { requestsInStatus, type PrintRequest } from "@/lib/requests";
import { PURPOSES, formatDims, purposeLabel } from "@/lib/requestRules";
import { StatusPill } from "@/components/requests/StatusPill";

export const metadata = { title: "Committee review" };

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });
const priority = (p: string) => PURPOSES.find((x) => x.key === p)?.priority ?? 9;

function Rows({ list, empty }: { list: PrintRequest[]; empty: string }) {
  return (
    <ul className="list">
      {list.map((r) => (
        <li key={r.id} className="stack" style={{ gap: 4 }}>
          <div className="row" style={{ gap: 10 }}>
            <Link href={`/review/${r.id}`} style={{ fontWeight: 600 }}>{r.title}</Link>
            <StatusPill status={r.status} />
          </div>
          <div className="small muted">
            {purposeLabel(r.purpose)}
            {r.dims ? ` · ${formatDims(r.dims)}` : ""}
            {r.createdAt ? ` · sent ${fmt.format(r.createdAt)}` : ""}
            {r.round > 1 ? ` · updated (round ${r.round})` : ""}
          </div>
        </li>
      ))}
      {list.length === 0 ? <li className="muted">{empty}</li> : null}
    </ul>
  );
}

export default async function ReviewListPage() {
  const { member } = await requireRole("committee");
  const [s, open, changes] = await Promise.all([getSettings(), requestsInStatus(["submitted", "review"]), requestsInStatus(["changes"])]);
  // Purpose priority first, then the oldest; a member's own requests are left to the others.
  const waiting = open.filter((r) => r.member !== member.id).sort((a, b) => priority(a.purpose) - priority(b.purpose));
  const needed = Number(s.approvalsPerRequest ?? 1);
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <div className="eyebrow">Committee</div>
        <h1>Requests to talk through</h1>
        <p className="lead">
          {waiting.length} waiting · {needed} approval{needed === 1 ? "" : "s"} needed each. Review is a conversation about
          responsibility, not a rejection.
        </p>
      </div>
      <section className="card">
        <h2>Waiting for the committee</h2>
        <Rows list={waiting} empty="Nothing waiting." />
      </section>
      <section className="card">
        <h2>Waiting for the member</h2>
        <Rows list={changes.filter((r) => r.member !== member.id)} empty="None." />
      </section>
    </div>
  );
}
