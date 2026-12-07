import Link from "next/link";
import { requireMember } from "@/lib/session";
import { roleLabel } from "@/lib/roles";

export const metadata = { title: "Dashboard" };

// Phase 1 dashboard. Allowance, requests and sessions arrive in Phases 2 and 3.
export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { member } = await requireMember();
  const { denied } = await searchParams;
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
      <div className="grid">
        <div className="card main">
          <h2>Print requests</h2>
          <p className="muted" style={{ margin: 0 }}>
            Uploading a file and asking for a print opens here soon. You will see your monthly allowance, your active
            requests and the conversation with the committee.
          </p>
        </div>
        <div className="card side">
          <h2>Your profile</h2>
          <p className="muted" style={{ margin: 0 }}>See what you agreed to, change your photo choice, or download your data.</p>
          <div><Link href="/profile" className="btn-outline">Open profile</Link></div>
        </div>
      </div>
    </div>
  );
}
