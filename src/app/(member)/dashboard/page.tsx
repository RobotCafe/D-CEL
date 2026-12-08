import Link from "next/link";
import { hasRole, requireMember } from "@/lib/session";
import { roleLabel } from "@/lib/roles";
import { getSettings } from "@/lib/settings/store";
import { isActive, memberRequests, requestsInStatus } from "@/lib/requests";
import { StatusPill } from "@/components/requests/StatusPill";

export const metadata = { title: "Dashboard" };

// Sessions and the monthly allowance arrive in Phase 3.
export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { member } = await requireMember();
  const { denied } = await searchParams;
  const committee = hasRole(member, "committee");
  const [s, mine, waiting] = await Promise.all([
    getSettings(),
    memberRequests(member.id),
    committee ? requestsInStatus(["submitted", "review"]) : Promise.resolve([]),
  ]);
  const active = mine.filter(isActive);
  const toReview = waiting.filter((r) => r.member !== member.id).length;
  const cap = typeof s.activeJobsPerMember === "number" ? s.activeJobsPerMember : null;
  const firstName = (member.name ?? "").split(" ")[0] || "there";

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Hello, {firstName}</h1>
        <p className="lead">
          You are a member{member.roles.length ? `, with these roles: ${member.roles.map(roleLabel).join(", ")}` : ""}.
        </p>
      </div>
      {denied ? <div className="error small">That page is for staff with a particular role. Ask an admin if you need it.</div> : null}
      {committee && toReview ? (
        <div className="notice solid row" style={{ justifyContent: "space-between" }}>
          <span><strong>{toReview}</strong> request{toReview === 1 ? "" : "s"} waiting for the committee.</span>
          <Link href="/review" className="btn-outline btn-sm">Review</Link>
        </div>
      ) : null}
      <div className="grid">
        <div className="card main">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>Your requests</h2>
            <Link href="/requests/new" className="btn">New request</Link>
          </div>
          {cap !== null ? (
            <p className="small muted" style={{ margin: 0 }}>{active.length} active, of {cap} at a time.</p>
          ) : null}
          <ul className="list">
            {active.slice(0, 6).map((r) => (
              <li key={r.id} className="row" style={{ justifyContent: "space-between" }}>
                <Link href={`/requests/${r.id}`} style={{ fontWeight: 600 }}>{r.title}</Link>
                <StatusPill status={r.status} />
              </li>
            ))}
            {active.length === 0 ? (
              <li className="muted small">Nothing on the go. Bring something broken, or a project you are working on.</li>
            ) : null}
          </ul>
          {mine.length > active.length ? <div className="small"><Link href="/requests">All my requests</Link></div> : null}
        </div>
        <div className="card side">
          <h2>Your profile</h2>
          <p className="muted" style={{ margin: 0 }}>See what you agreed to, which materials are in stock, change your photo choice, or download your data.</p>
          <div><Link href="/profile" className="btn-outline">Open profile</Link></div>
        </div>
      </div>
    </div>
  );
}
