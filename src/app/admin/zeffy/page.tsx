import { Timestamp } from "firebase-admin/firestore";
import { db, env } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { siteUrl } from "@/lib/email";
import { localDate } from "@/lib/queueRules";
import { formatMoney } from "@/lib/requestRules";
import { zeffyConfigured } from "@/lib/zeffy";
import { ActionForm } from "@/components/ActionForm";
import { addMembership, resolveFlag, syncZeffy } from "./actions";

export const metadata = { title: "Zeffy" };

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });
const when = (t: unknown) => (t instanceof Timestamp ? fmt.format(t.toDate()) : "");

export default async function AdminZeffy() {
  const [s, payments, events, memberships] = await Promise.all([
    getSettings(),
    db().collection("zeffyPayments").orderBy("at", "desc").limit(100).get(),
    db().collection("webhookEvents").orderBy("receivedAt", "desc").limit(30).get(),
    db().collection("memberships").orderBy("at", "desc").limit(30).get(),
  ]);
  const flagged = payments.docs.filter((d) => d.data().flag && !d.data().resolved);
  const campaigns = Array.from(new Set(payments.docs.map((d) => d.data().campaignId).filter(Boolean))) as string[];
  const webhookReady = !!env("ZEFFY_WEBHOOK_KEY");
  const tiers = Array.isArray(s.membershipTiers) ? (s.membershipTiers as string[]) : [];

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Zeffy</h1>
        <p className="lead">Memberships and print-cost payments. Every payment is checked against Zeffy before it counts.</p>
      </div>

      <section className="card stack">
        <h2>Set-up</h2>
        <ul className="list small">
          <li>API key: {zeffyConfigured() ? <span className="pill">Set</span> : <span className="pill warn">Not set: add ZEFFY_API_KEY in Vercel</span>}</li>
          <li>Webhook key: {webhookReady ? <span className="pill">Set</span> : <span className="pill warn">Not set: add ZEFFY_WEBHOOK_KEY in Vercel</span>}</li>
          <li>
            Webhook address for Zeffy (Settings → Integrations → Webhooks, event “payment completed”):{" "}
            <code>{siteUrl()}/api/zeffy/webhook?key=…</code> with the value of ZEFFY_WEBHOOK_KEY after <code>key=</code>.
          </li>
          <li>Print-cost campaign id: {s.zeffyPrintCostCampaignId ? <code>{String(s.zeffyPrintCostCampaignId)}</code> : <span className="muted">not set (Settings → Money)</span>}</li>
          <li>Membership campaign id: {s.zeffyMembershipCampaignId ? <code>{String(s.zeffyMembershipCampaignId)}</code> : <span className="muted">not set (Settings → Money)</span>}</li>
          <li>Tiers: {tiers.length ? tiers.join(" · ") : <span className="muted">none yet; every membership is recorded as “Member”</span>}</li>
          {campaigns.length ? <li>Campaign ids seen in payments so far: {campaigns.map((c) => <code key={c} style={{ marginRight: 8 }}>{c}</code>)}</li> : null}
        </ul>
        <ActionForm action={syncZeffy} submit="Check the last 7 days" button="btn-outline btn-sm" />
      </section>

      {flagged.length ? (
        <section className="card stack">
          <h2>Needs a look ({flagged.length})</h2>
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {flagged.map((d) => {
              const p = d.data();
              return (
                <li key={d.id} className="stack" style={{ gap: 6 }}>
                  <div className="row"><span className="pill warn">{p.flag}</span><strong>{formatMoney(p.amount)}</strong><span className="small muted">{p.kind} · {p.date} · {p.result}</span></div>
                  <ActionForm action={resolveFlag.bind(null, d.id)} submit="Dealt with" inline button="btn-outline btn-sm">
                    <label className="field">What was done<input name="note" maxLength={500} /></label>
                  </ActionForm>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="grid">
        <section className="card main stack">
          <h2>Payments</h2>
          <table className="data">
            <thead><tr><th>Date</th><th>Kind</th><th>Amount</th><th>Result</th><th>From</th></tr></thead>
            <tbody>
              {payments.docs.map((d) => {
                const p = d.data();
                return (
                  <tr key={d.id}>
                    <td>{p.date}</td>
                    <td>{p.kind}</td>
                    <td>{formatMoney(p.amount)}{p.refundStatus && p.refundStatus !== "none" ? ` (refund: ${p.refundStatus})` : ""}</td>
                    <td>{p.result}{p.flag && !p.resolved ? <span className="pill warn" style={{ marginLeft: 6 }}>{p.flag}</span> : null}</td>
                    <td>{p.source}</td>
                  </tr>
                );
              })}
              {payments.empty ? <tr><td colSpan={5} className="muted">No payments yet.</td></tr> : null}
            </tbody>
          </table>
        </section>
        <section className="card side stack">
          <h2>Record a membership</h2>
          <p className="small muted" style={{ margin: 0 }}>For cash, e-transfer or cheque. Zeffy memberships record themselves.</p>
          <ActionForm action={addMembership} submit="Record">
            <label className="field">Email<input name="email" type="email" required /></label>
            <label className="field">Name<input name="name" maxLength={120} /></label>
            <label className="field">Tier<input name="tier" list="tiers" defaultValue={tiers[0]?.split(":")[0] ?? "Member"} maxLength={60} /></label>
            <datalist id="tiers">{tiers.map((t) => <option key={t} value={t.split(":")[0].trim()} />)}</datalist>
            <label className="field">Amount received ($)<input name="amount" type="number" min={0} step="0.01" required /></label>
            <label className="field">Paid by
              <select name="method" defaultValue="cash"><option value="cash">Cash</option><option value="etransfer">E-transfer</option><option value="cheque">Cheque</option><option value="waived">Waived</option></select>
            </label>
            <label className="field">Paid on<input name="paidOn" type="date" defaultValue={localDate(new Date())} /></label>
          </ActionForm>
        </section>
      </div>

      <div className="grid">
        <section className="card main stack">
          <h2>Recent memberships</h2>
          <ul className="list small">
            {memberships.docs.map((d) => {
              const m = d.data();
              return <li key={d.id}><strong>{m.memberName}</strong> · {m.tier} · {formatMoney(m.amount)} by {m.method} · renews {m.renewsOn} · recorded by {m.recordedByName}</li>;
            })}
            {memberships.empty ? <li className="muted">None yet.</li> : null}
          </ul>
        </section>
        <section className="card side stack">
          <h2>Webhook log</h2>
          <ul className="list small">
            {events.docs.map((d) => {
              const e = d.data();
              return <li key={d.id}>{when(e.receivedAt)} · {e.source} · {e.handled ?? "received"}{e.flag ? ` · ${e.flag}` : ""}</li>;
            })}
            {events.empty ? <li className="muted">Nothing received yet.</li> : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
