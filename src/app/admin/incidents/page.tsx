import { Timestamp } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { ActionForm } from "@/components/ActionForm";
import { closeIncident } from "@/app/operator/incidentActions";

export const metadata = { title: "Incidents" };

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });

// Admins only. Funder reports show counts, never these details.
export default async function AdminIncidents() {
  const snap = await db().collection("incidents").orderBy("at", "desc").limit(200).get();
  const open = snap.docs.filter((d) => d.data().status !== "closed").length;
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Incident log</h1>
        <p className="lead">{snap.size} logged, {open} with follow-up open. Never public; reports show counts only.</p>
      </div>
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {snap.docs.map((d) => {
          const i = d.data();
          return (
            <li key={d.id} id={d.id} className="card">
              <div className="row">
                <strong>{i.when}</strong>
                <span className="small muted">{i.who}{i.involved ? `: ${i.involved}` : ""} · logged by {i.loggedByName}{i.at instanceof Timestamp ? ` on ${fmt.format(i.at.toDate())}` : ""}</span>
                {i.injury ? <span className="pill danger">Hurt</span> : null}
                {i.firstAid ? <span className="pill warn">First aid</span> : null}
                <span className={i.status === "closed" ? "pill grey" : "pill"}>{i.status === "closed" ? "Closed" : "Follow-up open"}</span>
              </div>
              <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{i.what}</p>
              <ActionForm action={closeIncident.bind(null, d.id)} submit="Save" button="btn-outline btn-sm">
                <label className="field">Follow-up<textarea name="followUp" defaultValue={i.followUp} maxLength={2000} /></label>
                <label className="field">What we will change<textarea name="changes" defaultValue={i.changes} maxLength={2000} /></label>
                <label className="check light"><input type="checkbox" name="closed" defaultChecked={i.status === "closed"} /> Closed</label>
              </ActionForm>
            </li>
          );
        })}
        {snap.empty ? <li className="muted">No incidents logged.</li> : null}
      </ul>
    </div>
  );
}
