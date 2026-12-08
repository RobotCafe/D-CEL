import { formatMoney, purposeLabel } from "@/lib/requestRules";
import type { PublicSummary } from "@/lib/summary";

const n = new Intl.NumberFormat("en-CA", { maximumFractionDigits: 1 });

/** The public impact figures from summary/public. Totals only; no names, no estimate of waste avoided. */
export function ImpactFigures({ summary, compact = false }: { summary: PublicSummary | null; compact?: boolean }) {
  if (!summary || summary.printsDone + summary.printsFailed === 0) {
    return <p className="muted" style={{ margin: 0 }}>We will show the real numbers here, failed prints included, once printing starts.</p>;
  }
  const s = summary;
  const figures = [
    { label: "Plastic printed", value: `${n.format(s.plasticKg)} kg`, note: s.printsFailed ? `includes ${s.printsFailed} failed print${s.printsFailed === 1 ? "" : "s"}` : null },
    { label: "Print hours", value: n.format(s.printHours), note: `${s.printsDone} print${s.printsDone === 1 ? "" : "s"} finished` },
    { label: "Electricity", value: s.kWh === null ? "Not measured yet" : `${n.format(s.kWh)} kWh`, note: s.kWh !== null && s.kWhEstimated ? "estimate" : s.kWh !== null ? "measured" : null },
    { label: "Things repaired", value: String(s.confirmedRepairs), note: "confirmed repairs, instead of replacing" },
  ];
  return (
    <div className="stack" style={{ gap: 16 }}>
      <dl className="row" style={{ gap: 24, margin: 0, alignItems: "flex-start" }}>
        {figures.map((f) => (
          <div key={f.label} style={{ minWidth: 130 }}>
            <dt className="small muted">{f.label}</dt>
            <dd style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>{f.value}</dd>
            {f.note ? <dd className="small muted" style={{ margin: 0 }}>{f.note}</dd> : null}
          </div>
        ))}
      </dl>
      {!compact ? (
        <>
          <p style={{ margin: 0 }}>
            <strong>Cost to run:</strong> {s.costToRun === null ? "not known until the board sets the rates" : formatMoney(s.costToRun)} in filament,
            power and wear (at the published rates). <strong>Recovered:</strong> {formatMoney(s.recovered)} from members
            {s.coveredByBursary ? `, plus ${formatMoney(s.coveredByBursary)} covered by DICES bursaries` : ""}.
          </p>
          <div>
            <h3 style={{ margin: "0 0 6px" }}>Prints by purpose</h3>
            <ul className="list small">
              {Object.entries(s.byPurpose).sort((a, b) => b[1] - a[1]).map(([p, count]) => (
                <li key={p}>{purposeLabel(p)}: {count}</li>
              ))}
            </ul>
          </div>
          {s.repairPhotos.length ? (
            <div className="row" style={{ gap: 12 }}>
              {s.repairPhotos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.small} src={p.small} alt={p.title} width={160} height={120} style={{ objectFit: "cover", borderRadius: 8 }} />
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
