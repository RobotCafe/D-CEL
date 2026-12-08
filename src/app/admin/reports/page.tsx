import { buildReport, readRange } from "@/lib/reports";
import { formatMoney } from "@/lib/requestRules";

export const metadata = { title: "Reports" };

type Row = { label: string; [k: string]: string | number };

function Table({ title, head, rows, keys }: { title: string; head: string[]; rows: Row[]; keys: string[] }) {
  return (
    <section className="card stack">
      <h2>{title}</h2>
      {rows.length ? (
        <table className="data">
          <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>{[<td key="l">{r.label}</td>, ...keys.map((k) => <td key={k}>{r[k]}</td>)]}</tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted small" style={{ margin: 0 }}>Nothing in this period.</p>}
    </section>
  );
}

// For CFEC and the board: counts and totals only, never names.
export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const range = readRange(await searchParams);
  const r = await buildReport(range);
  const t = r.totals;
  const qs = new URLSearchParams({ ...(range.from ? { from: range.from } : {}), ...(range.to ? { to: range.to } : {}) });
  const figures: [string, string | number][] = [
    ["Sessions held", r.sessionsHeld],
    ["Check-ins", r.attendanceByProgram.reduce((a, x) => a + x.visits, 0)],
    ["Different people", r.uniquePeople],
    ["Prints finished", t.printsDone],
    ["Failed prints", t.printsFailed],
    ["Plastic printed", `${t.plasticKg} kg`],
    ["Print hours", t.printHours],
    ["Electricity", t.kWh === null ? "Not measured" : `${t.kWh} kWh${t.kWhEstimated ? " (estimate)" : ""}`],
    ["Cost to run", t.costToRun === null ? "Rates not set" : formatMoney(t.costToRun)],
    ["Recovered from members", formatMoney(t.recovered)],
    ["Covered by bursaries", formatMoney(t.coveredByBursary)],
    ["Confirmed repairs", t.confirmedRepairs],
    ["Photos of finished prints", r.photos],
    ["Incidents logged (count only)", r.incidents],
  ];
  const jobKeys = ["prints", "failed", "grams", "hours", "kWh"];
  const jobHead = ["", "Finished", "Failed", "Grams", "Hours", "kWh"];
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Reports</h1>
        <p className="lead">For CFEC and the board. Counts and totals by program, age group and purpose; no names.</p>
      </div>
      <form className="row card" style={{ alignItems: "end", gap: 12 }}>
        <label className="field">From<input type="date" name="from" defaultValue={range.from ?? ""} /></label>
        <label className="field">To<input type="date" name="to" defaultValue={range.to ?? ""} /></label>
        <button className="btn btn-sm">Show</button>
        <a className="btn-outline btn-sm" href={`/admin/reports/export${qs.size ? `?${qs}` : ""}`}>Download CSV</a>
      </form>
      <section className="card">
        <dl className="row" style={{ gap: 24, margin: 0 }}>
          {figures.map(([label, value]) => (
            <div key={label} style={{ minWidth: 140 }}>
              <dt className="small muted">{label}</dt>
              <dd style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Table title="Attendance by program" head={["", "Sessions", "Check-ins", "Different people"]} rows={r.attendanceByProgram} keys={["sessions", "visits", "people"]} />
      <Table title="Attendance by age group" head={["", "Check-ins", "Different people"]} rows={r.attendanceByAge} keys={["visits", "people"]} />
      <Table title="Prints by program" head={jobHead} rows={r.jobsByProgram} keys={jobKeys} />
      <Table title="Prints by age group" head={jobHead} rows={r.jobsByAge} keys={jobKeys} />
      <Table title="Prints by purpose" head={jobHead} rows={r.jobsByPurpose} keys={jobKeys} />
      <p className="small muted">Age groups come from members&apos; profiles; members who have not given one are counted as &quot;Not given&quot;.</p>
    </div>
  );
}
