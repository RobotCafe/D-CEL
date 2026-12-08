import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { COLLECTIONS, materialLabel, type CollectionSpec, type RecordValues } from "@/lib/adminCollections";
import { RecordForm } from "./RecordForm";

export async function CollectionPage({ name }: { name: CollectionSpec["name"] }) {
  const spec = COLLECTIONS[name];
  const [snap, s, programs] = await Promise.all([
    db().collection(name).orderBy("createdAt", "asc").limit(300).get(),
    getSettings(),
    spec.fields.some((f) => f.options === "programs") ? db().collection("programs").get() : null,
  ]);
  // Combo fields: the common choices, then any other values already saved.
  const combos = Object.fromEntries(
    spec.fields
      .filter((f) => f.type === "combo")
      .map((f) => {
        const common = Array.isArray(f.options) ? f.options : [];
        const saved = snap.docs.map((d) => d.data()[f.key]).filter((v): v is string => typeof v === "string" && v !== "");
        const extra = [...new Set(saved)].filter((v) => !common.includes(v)).sort();
        return [`combo:${f.key}`, [...common, ...extra].map((v) => ({ value: v, label: v }))];
      }),
  );
  const options: Record<string, { value: string; label: string }[]> = {
    ...combos,
    ageGroups: (Array.isArray(s.ageGroups) ? s.ageGroups : []).map((g) => ({ value: g, label: g })),
    programs: programs ? programs.docs.map((d) => ({ value: d.id, label: String(d.data().title ?? d.id) })) : [],
  };
  // Only the spec's fields go to the browser (timestamps and audit fields stay on the server).
  const rows = snap.docs.map((d) => {
    const data = d.data();
    const values: RecordValues = Object.fromEntries(spec.fields.map((f) => [f.key, data[f.key] ?? null]));
    // Materials have no single title field: show "type, colour".
    if (spec.name === "materials") values.label = materialLabel(data);
    return { id: d.id, values };
  });

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>{spec.title}</h1>
        <p className="lead">{spec.intro}</p>
      </div>
      <section className="card">
        <h2>Add a {spec.singular}</h2>
        <RecordForm spec={spec} id={null} values={{}} options={options} />
      </section>
      <section className="card">
        <h2>{spec.title} ({rows.length})</h2>
        <ul className="list">
          {rows.map((r) => (
            <li key={r.id}>
              <details>
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                  {String(r.values[spec.titleField] ?? "(untitled)")}{" "}
                  {r.values.active === false ? <span className="pill grey">inactive</span> : null}
                </summary>
                <div style={{ paddingTop: 12 }}>
                  <RecordForm spec={spec} id={r.id} values={r.values} options={options} />
                </div>
              </details>
            </li>
          ))}
          {rows.length === 0 ? <li className="muted">None yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}
