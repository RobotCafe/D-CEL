import { db } from "@/lib/firebase/admin";
import { memberFromDoc } from "@/lib/members";
import { getSettings } from "@/lib/settings/store";
import { gateStatus, requiredVersions } from "@/lib/agreements";
import { ROLES, VOLUNTEER_STAGES, roleLabel } from "@/lib/roles";
import { InviteForm, MemberRolesForm } from "./RoleForms";

export const metadata = { title: "Roles" };

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });

export default async function RolesPage() {
  const [membersSnap, changesSnap, invitesSnap, s] = await Promise.all([
    db().collection("members").orderBy("createdAt", "desc").limit(500).get(),
    db().collection("roleChanges").orderBy("at", "desc").limit(50).get(),
    db().collection("invites").where("acceptedAt", "==", null).limit(100).get(),
    getSettings(),
  ]);
  const members = membersSnap.docs.map((d) => memberFromDoc(d.id, d.data())).filter((m) => !m.deleted);
  const required = requiredVersions(s.photoReleaseRequired !== false);
  const ageGroups = Array.isArray(s.ageGroups) ? s.ageGroups : [];

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Roles</h1>
        <p className="lead">Only admins assign roles, and every change is logged. Signing up never grants a role.</p>
      </div>
      <div className="grid">
        <section className="card main">
          <h2>Members ({members.length})</h2>
          <ul className="list">
            {members.map((m) => {
              const gate = gateStatus(m, required);
              return (
                <li key={m.id} className="stack" style={{ gap: 8 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <div>
                      <strong>{m.name ?? "(name not given yet)"}</strong> <span className="small muted">{m.email}</span>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      {gate.state === "ok" ? <span className="pill">Member</span> : gate.state === "waiting-for-guardian" ? <span className="pill warn">Waiting for guardian</span> : <span className="pill grey">Agreements not done</span>}
                      {m.isMinor ? <span className="pill warn">Under 18</span> : null}
                      {m.photoOptOut ? <span className="pill danger">Do not photograph</span> : null}
                    </div>
                  </div>
                  <MemberRolesForm m={{ id: m.id, roles: m.roles, volunteerStage: m.volunteerStage, orientationDate: m.orientationDate, ageGroup: m.ageGroup }} ageGroups={ageGroups} />
                </li>
              );
            })}
            {members.length === 0 ? <li className="muted">No members yet.</li> : null}
          </ul>
        </section>
        <div className="side stack" style={{ gap: 24 }}>
          <section className="card">
            <h2>Invite someone</h2>
            <InviteForm />
            {invitesSnap.size ? (
              <div className="small muted">Waiting to sign in: {invitesSnap.docs.map((d) => d.data().email).join(", ")}</div>
            ) : null}
          </section>
          <section className="card">
            <h2>Volunteer path</h2>
            <ol className="small" style={{ margin: 0, paddingLeft: 20 }}>
              {VOLUNTEER_STAGES.map((v) => <li key={v.id}>{v.label}</li>)}
            </ol>
            <p className="tiny muted" style={{ margin: 0 }}>Anyone who will work with minors needs a vulnerable-sector check at vetting.</p>
          </section>
          <section className="card">
            <h2>Role changes</h2>
            <ul className="list small">
              {changesSnap.docs.map((d) => {
                const c = d.data();
                return (
                  <li key={d.id}>
                    <strong>{c.byName}</strong> {c.action} {roleLabel(c.role)} {c.action === "granted" ? "to" : "from"} {c.memberName}
                    {c.note ? <span className="muted"> ({c.note})</span> : null}
                    <div className="tiny muted">{c.at ? fmt.format(c.at.toDate()) : ""}</div>
                  </li>
                );
              })}
              {changesSnap.empty ? <li className="muted">No changes yet.</li> : null}
            </ul>
          </section>
          <section className="card">
            <h2>What each role does</h2>
            <ul className="list small">
              {ROLES.map((r) => <li key={r.id}><strong>{r.label}.</strong> {r.description}</li>)}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
