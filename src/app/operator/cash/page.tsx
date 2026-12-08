import { db } from "@/lib/firebase/admin";
import { localDate } from "@/lib/queueRules";
import { formatMoney } from "@/lib/requestRules";
import { sessionDateLabel } from "@/lib/sessions";
import { ActionForm } from "@/components/ActionForm";
import { cashTotals } from "@/lib/cash";
import { recordCount } from "../cashActions";

export const metadata = { title: "Cash box" };

export default async function CashPage({ searchParams }: PageProps<"/operator/cash">) {
  const { date: asked } = await searchParams;
  const date = typeof asked === "string" && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : localDate(new Date());
  const [{ float, taken, expected, count, floatSet }, counts] = await Promise.all([
    cashTotals(date),
    db().collection("cashCounts").orderBy("date", "desc").limit(20).get(),
  ]);
  const today = counts.docs.find((d) => d.id === date)?.data();
  return (
    <div className="wrap page" style={{ maxWidth: 900 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>Cash box</h1>
        <p className="lead">{sessionDateLabel(date)}. Count the box at close and record it here.</p>
      </div>
      <section className="card">
        <dl className="facts">
          <dt>Opening float</dt><dd>{formatMoney(float)}{floatSet ? "" : " (set the float in Settings)"}</dd>
          <dt>Cash taken</dt><dd>{formatMoney(taken)} ({count} payment{count === 1 ? "" : "s"})</dd>
          <dt>Expected</dt><dd><strong>{formatMoney(expected)}</strong></dd>
          {today ? (<><dt>Counted</dt><dd>{formatMoney(today.counted)} ({today.difference === 0 ? "matches" : `${today.difference > 0 ? "over" : "short"} by ${formatMoney(Math.abs(today.difference))}`}), by {today.byName}</dd></>) : null}
        </dl>
        <ActionForm action={recordCount.bind(null, date)} submit={today ? "Update count" : "Save count"} inline>
          <label className="field">Counted at close ($)<input type="number" name="counted" min={0} step="0.01" required defaultValue={today?.counted} /></label>
          <label className="field">Note<input type="text" name="note" maxLength={500} defaultValue={today?.note ?? ""} /></label>
        </ActionForm>
      </section>
      <section className="card">
        <h2>Recent counts</h2>
        <table className="data">
          <thead><tr><th>Date</th><th>Float</th><th>Taken</th><th>Expected</th><th>Counted</th><th>Difference</th></tr></thead>
          <tbody>
            {counts.docs.map((d) => {
              const c = d.data();
              return (
                <tr key={d.id}>
                  <td><a href={`/operator/cash?date=${c.date}`}>{c.date}</a></td>
                  <td>{formatMoney(c.float)}</td><td>{formatMoney(c.taken)}</td><td>{formatMoney(c.expected)}</td><td>{formatMoney(c.counted)}</td>
                  <td>{c.difference === 0 ? "None" : formatMoney(c.difference)}</td>
                </tr>
              );
            })}
            {counts.empty ? <tr><td colSpan={6} className="muted">No counts yet.</td></tr> : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
