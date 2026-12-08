import { db } from "@/lib/firebase/admin";
import { materialLabel, COLLECTIONS } from "@/lib/adminCollections";
import { ActionForm } from "@/components/ActionForm";
import { addStock, adjustStock } from "../stockActions";

export const metadata = { title: "Stock" };

export default async function StockPage() {
  const [matSnap, spoolSnap] = await Promise.all([db().collection("materials").get(), db().collection("spools").get()]);
  const materials = matSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown> & { id: string })
    .filter((m) => m.active !== false)
    .map((m) => {
      const grams = Number(m.gramsRemaining ?? 0);
      const threshold = typeof m.lowStockThresholdGrams === "number" ? m.lowStockThresholdGrams : null;
      const spools = spoolSnap.docs.map((d) => d.data()).filter((sp) => sp.material === m.id);
      const costed = spools.filter((sp) => typeof sp.cost === "number" && sp.startGrams > 0);
      const perGram = costed.length ? costed.reduce((t, sp) => t + sp.cost, 0) / costed.reduce((t, sp) => t + sp.startGrams, 0) : null;
      return { id: m.id, label: materialLabel(m), grams, threshold, openSpools: spools.filter((sp) => !sp.finished).length, perGram, alerted: !!m.lowAlertSentAt };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
  const types = (COLLECTIONS.materials.fields.find((f) => f.key === "type")?.options ?? []) as string[];
  const colours = (COLLECTIONS.materials.fields.find((f) => f.key === "colour")?.options ?? []) as string[];

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Stock and materials</h1>
        <p className="lead">
          Each finished job subtracts the grams the operator enters. The request form only offers materials in stock. A low-stock email goes
          out once when a material drops below its alert, and repeats on the reminder interval in settings until stock is added.
        </p>
      </div>
      <section className="card">
        <h2>Filament in stock</h2>
        <table className="data">
          <thead><tr><th>Material</th><th>Left</th><th>Alert below</th><th>Open spools</th><th>Cost per gram</th><th>Weighed it?</th></tr></thead>
          <tbody>
            {materials.map((m) => {
              const state = m.grams <= 0 ? ["Out", "pill danger"] : m.threshold !== null && m.grams <= m.threshold ? ["Low", "pill warn"] : ["OK", "pill"];
              return (
                <tr key={m.id}>
                  <td>{m.label}</td>
                  <td>{Math.round(m.grams)} g <span className={state[1]}>{state[0]}</span>{m.alerted ? <span className="tiny muted"> alert sent</span> : null}</td>
                  <td>{m.threshold !== null ? `${m.threshold} g` : "Not set"}</td>
                  <td>{m.openSpools}</td>
                  <td>{m.perGram !== null ? `$${m.perGram.toFixed(3)}` : ""}</td>
                  <td>
                    <ActionForm action={adjustStock.bind(null, m.id)} submit="Set" button="btn-outline btn-sm" inline>
                      <input type="number" name="grams" min={0} step="any" required aria-label={`Weighed grams of ${m.label}`} style={{ width: 100 }} />
                    </ActionForm>
                  </td>
                </tr>
              );
            })}
            {materials.length === 0 ? <tr><td colSpan={6} className="muted">No materials yet. Add stock below.</td></tr> : null}
          </tbody>
        </table>
        <p className="tiny muted" style={{ margin: 0 }}>Cost per gram is the average of recorded spool costs, for the rate sheet. Edit details at Admin → Materials.</p>
      </section>
      <section className="card">
        <h2>Add stock</h2>
        <p className="small muted" style={{ margin: 0 }}>New spools arrived? Add them to an existing material, or create a new type and colour.</p>
        <ActionForm action={addStock} submit="Add to stock">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, alignItems: "end" }}>
            <label className="field">Material
              <select name="materialId" required defaultValue="">
                <option value="" disabled>Choose…</option>
                <option value="new">+ New type and colour…</option>
                {materials.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            <label className="field">Type (for a new one)
              <input type="text" name="type" list="stock-types" maxLength={120} />
            </label>
            <label className="field">Colour (for a new one)
              <input type="text" name="colour" list="stock-colours" maxLength={120} />
            </label>
            <label className="field">Brand<input type="text" name="brand" maxLength={120} /></label>
            <label className="field">Spools<input type="number" name="count" min={1} max={100} defaultValue={1} required /></label>
            <label className="field">Weight each (g)<input type="number" name="weight" min={1} step="any" defaultValue={1000} required /></label>
            <label className="field">Cost each ($)<input type="number" name="cost" min={0} step="0.01" /></label>
            <label className="field">Alert below (g)<input type="number" name="threshold" min={0} step="any" /></label>
          </div>
          <datalist id="stock-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
          <datalist id="stock-colours">{colours.map((c) => <option key={c} value={c} />)}</datalist>
        </ActionForm>
      </section>
    </div>
  );
}
