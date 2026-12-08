import { requireMember } from "@/lib/session";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { AGREEMENTS } from "@/lib/agreements";
import { roleLabel } from "@/lib/roles";
import { materialOptions } from "@/lib/requests";
import { PAYMENT_METHODS } from "@/lib/queueRules";
import { formatMoney } from "@/lib/requestRules";
import { membershipActive } from "@/lib/zeffy";
import { DeletionForm, PhotoOptOutForm } from "./ProfileForms";

export const metadata = { title: "Profile" };

const METHOD_LABEL: Record<string, string> = { cash: "Cash", etransfer: "E-transfer", cheque: "Cheque", waived: "Waived", zeffy: "Zeffy", card: "Zeffy (card)" };

const dateFmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Vancouver" });

export default async function ProfilePage() {
  const { member } = await requireMember();
  const s = await getSettings();
  const [agreementsSnap, openDelete, materials, paymentsSnap, membershipSnap] = await Promise.all([
    db().collection("agreements").where("member", "==", member.id).get(),
    db().collection("dataRequests").where("member", "==", member.id).where("type", "==", "delete").where("status", "==", "open").limit(1).get(),
    materialOptions(),
    db().collection("payments").where("member", "==", member.id).get(),
    db().collection("memberships").where("member", "==", member.id).get(),
  ]);
  const payments = [
    ...paymentsSnap.docs.map((d) => ({ ...d.data(), for: "Print job" })),
    ...membershipSnap.docs.map((d) => ({ ...d.data(), date: d.data().lastPaidOn, received: d.data().amount, for: `Membership (${d.data().tier})` })),
  ].sort((a, b) => String((b as { date?: string }).date).localeCompare(String((a as { date?: string }).date))) as Record<string, unknown>[];
  const ms = member.membership;
  const showGrams = s.showExactStockGrams === true;
  const records = agreementsSnap.docs.map((d) => d.data());

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>{member.name}</h1>
        <p className="lead">Your agreements, payments and data.</p>
      </div>
      <div className="grid">
        <div className="main stack" style={{ gap: 24 }}>
          <section className="card">
            <h2>What you agreed to</h2>
            <ul className="list">
              {AGREEMENTS.map((a) => {
                const rec = records.find((r) => r.document === a.id && r.version === member.agreed[a.id]);
                return (
                  <li key={a.id}>
                    <a href={`/terms/${a.id}`} style={{ fontWeight: 600 }}>{a.title}</a>
                    <div className="small muted">
                      {rec
                        ? `Version ${rec.version} · agreed ${dateFmt.format(rec.acceptedAt.toDate())}${
                            rec.guardian?.confirmedAt ? ` · confirmed by ${rec.guardian.name ?? "your guardian"}` : ""
                          }`
                        : "Not agreed"}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="card">
            <h2>Photos</h2>
            <PhotoOptOutForm optOut={member.photoOptOut} />
          </section>
          <section className="card">
            <h2>Club membership</h2>
            {ms ? (
              <p style={{ margin: 0 }}>
                {ms.tier}, {membershipActive(ms) ? <>paid up until <strong>{ms.renewsOn}</strong></> : <>lapsed on {ms.renewsOn}</>}. Member since {ms.since}.
              </p>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>No club membership on record. Join or renew through DICES on Zeffy, using the email you sign in with ({member.email}), and it shows here.</p>
            )}
          </section>
          <section className="card">
            <h2>Payments</h2>
            {payments.length ? (
              <table className="data">
                <thead><tr><th>Date</th><th>For</th><th>How</th><th>Amount</th></tr></thead>
                <tbody>
                  {payments.map((p, i) => (
                    <tr key={i}>
                      <td>{String(p.date ?? "")}</td>
                      <td>{String(p.for)}</td>
                      <td>{METHOD_LABEL[String(p.method)] ?? PAYMENT_METHODS.find((m) => m.key === p.method)?.label ?? String(p.method)}</td>
                      <td>{p.method === "bursary" || p.method === "waiver" || p.method === "waived" ? "Covered" : formatMoney(Number(p.received))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>No payments yet. Your payments toward print costs show here, stored in Canada.</p>
            )}
          </section>
        </div>
        <div className="side stack" style={{ gap: 24 }}>
          <section className="card">
            <h2>Your account</h2>
            <dl className="small" style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px" }}>
              <dt className="muted">Email</dt><dd style={{ margin: 0 }}>{member.email}</dd>
              <dt className="muted">Age group</dt><dd style={{ margin: 0 }}>{member.ageGroup ?? "Not given"}</dd>
              <dt className="muted">Roles</dt><dd style={{ margin: 0 }}>{member.roles.length ? member.roles.map(roleLabel).join(", ") : "Member"}</dd>
              <dt className="muted">Orientation</dt><dd style={{ margin: 0 }}>{member.orientationDate ?? "Not yet"}</dd>
            </dl>
          </section>
          <section className="card">
            <h2>Materials in stock</h2>
            <ul className="list small">
              {materials.map((m) => (
                <li key={m.id} className="row" style={{ justifyContent: "space-between" }}>
                  <span>{m.label}</span>
                  {m.inStock ? (
                    <span className={m.low ? "pill warn" : "pill"}>
                      {showGrams && m.gramsRemaining !== null ? `${Math.round(m.gramsRemaining)} g` : m.low ? "Low" : "Available"}
                    </span>
                  ) : (
                    <span className="pill grey">Out</span>
                  )}
                </li>
              ))}
              {materials.length === 0 ? <li className="muted">The materials list is being set up.</li> : null}
            </ul>
          </section>
          <section className="card">
            <h2>Your data</h2>
            <p className="small" style={{ margin: 0 }}>
              Download everything we hold about you, or ask us to delete your account. We answer within{" "}
              {String(s.dataRequestResponseDays ?? "[time to be set]")} days. We keep only what accounting and reports need, with no name.
            </p>
            <div><a className="btn-outline btn-sm" href="/api/me/export">Download my data</a></div>
            <DeletionForm pending={!openDelete.empty} isMinor={!!member.isMinor} />
          </section>
        </div>
      </div>
    </div>
  );
}
