import { ActionForm } from "@/components/ActionForm";
import { logIncident } from "../incidentActions";

export const metadata = { title: "Incident log" };

export default function IncidentsPage() {
  return (
    <div className="wrap page" style={{ maxWidth: 860 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>Log an incident</h1>
        <p className="lead">Quick to fill in at a session. Seen only by administrators, never public. We log to learn and make changes.</p>
      </div>
      <section className="card">
        <ActionForm action={logIncident} submit="Save and email admins">
          <label className="field">Date and time<input type="text" name="when" required maxLength={40} placeholder="Wed 9 Dec, 5:15 pm" /></label>
          <fieldset className="row" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Who was involved</legend>
            {["member", "volunteer", "visitor"].map((w) => (
              <label key={w} className="check light"><input type="radio" name="who" value={w} required /> {w[0].toUpperCase() + w.slice(1)}</label>
            ))}
          </fieldset>
          <label className="field">Name or names (optional)<input type="text" name="involved" maxLength={300} /></label>
          <label className="field">What happened<textarea name="what" required maxLength={2000} /></label>
          <div className="row">
            <label className="check light"><input type="checkbox" name="injury" /> Someone was hurt</label>
            <label className="check light"><input type="checkbox" name="firstAid" /> First aid given</label>
          </div>
          <label className="field">Follow-up<textarea name="followUp" maxLength={2000} /></label>
          <label className="field">What we will change<textarea name="changes" maxLength={2000} /></label>
        </ActionForm>
      </section>
    </div>
  );
}
