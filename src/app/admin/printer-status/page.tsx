import { Timestamp } from "firebase-admin/firestore";
import { db, env } from "@/lib/firebase/admin";
import { siteUrl } from "@/lib/email";
import { bridgeHealth } from "@/lib/bridgeRules";
import { bridges, printerStatuses } from "@/lib/printers";
import { jobsInStatus } from "@/lib/jobs";
import { readSummary } from "@/lib/summary";
import { PrinterCard } from "@/components/PrinterCard";
import { AutoRefresh } from "@/components/AutoRefresh";
import { ActionForm } from "@/components/ActionForm";
import { clearAlerts, recomputeSummary } from "./actions";

export const metadata = { title: "Printer status" };

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });
const HEALTH: Record<string, [string, string]> = {
  online: ["pill", "Online"],
  late: ["pill warn", "Late"],
  offline: ["pill danger", "Offline"],
  never: ["pill grey", "Never heard from"],
};

export default async function PrinterStatusPage() {
  const nowDate = new Date();
  const now = nowDate.getTime();
  const [printersSnap, statuses, bridgeList, printing, alertsSnap, summary] = await Promise.all([
    db().collection("printers").get(),
    printerStatuses(),
    bridges(),
    jobsInStatus(["printing"]),
    db().collection("printerAlerts").orderBy("at", "desc").limit(20).get(),
    readSummary(),
  ]);
  const printers = printersSnap.docs.filter((d) => d.data().active !== false).map((d) => ({ id: d.id, name: String(d.data().name ?? "Printer") })).sort((a, b) => a.name.localeCompare(b.name));
  const unseen = alertsSnap.docs.filter((d) => !d.data().seen).length;

  return (
    <div className="wrap page">
      <AutoRefresh seconds={20} />
      <div className="stack" style={{ gap: 6 }}>
        <h1>Printer status</h1>
        <p className="lead">Live from the bridge at the space. If the bridge is offline, operators mark jobs started and done by hand as usual.</p>
      </div>

      <section className="card stack">
        <h2>Bridge</h2>
        {bridgeList.length ? (
          <ul className="list small">
            {bridgeList.map((b) => {
              const [cls, label] = HEALTH[bridgeHealth(b.lastSeen?.getTime() ?? null, now)];
              return (
                <li key={b.id}>
                  <span className={cls}>{label}</span> <strong>{b.id}</strong>
                  {b.lastSeen ? ` · last heard ${fmt.format(b.lastSeen)}` : ""} · reporting {b.printers} printer{b.printers === 1 ? "" : "s"}
                  {b.version ? ` · version ${b.version}` : ""}
                  {b.unknown.length ? <div className="error small">It reports printer ids this site does not know: {b.unknown.join(", ")}. Copy the ids below into the bridge&apos;s settings.</div> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>No bridge has reported yet. Until one does, printer times are estimates from the sliced hours.</p>
        )}
        <details className="small">
          <summary style={{ cursor: "pointer" }}>Setting up the bridge</summary>
          <ul>
            <li>Secret: {env("BRIDGE_SECRET") ? <span className="pill">BRIDGE_SECRET is set</span> : <span className="pill warn">add BRIDGE_SECRET in Vercel</span>}. The bridge needs the same value.</li>
            <li>Address it posts to: <code>{siteUrl()}/api/bridge/status</code></li>
            <li>Printer ids for its settings: {printers.map((p) => <span key={p.id} style={{ marginRight: 12 }}>{p.name} <code>{p.id}</code></span>)}</li>
            <li>The program and step-by-step instructions are in the <code>bridge/</code> folder of the code.</li>
          </ul>
        </details>
      </section>

      <div className="grid">
        {printers.map((p) => {
          const job = printing.find((j) => j.printerId === p.id);
          return <PrinterCard key={p.id} name={p.name} status={statuses.get(p.id) ?? null} job={job ? { title: job.title, startedAt: job.startedAt, hours: job.hours } : null} now={now} detail />;
        })}
        {printers.length === 0 ? <p className="muted">Add printers in Admin → Printers.</p> : null}
      </div>

      <div className="grid">
        <section className="card main stack">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>Alerts</h2>
            {unseen ? <ActionForm action={clearAlerts} submit={`Clear ${unseen}`} button="btn-outline btn-sm" /> : null}
          </div>
          <ul className="list small">
            {alertsSnap.docs.map((d) => {
              const a = d.data();
              return (
                <li key={d.id} style={{ opacity: a.seen ? 0.6 : 1 }}>
                  <span className={a.kind === "finished" ? "pill" : "pill danger"}>{a.kind === "finished" ? "Finished" : "Stopped"}</span>{" "}
                  {a.printerName}{a.title ? ` · ${a.title}` : ""}{a.at instanceof Timestamp ? ` · ${fmt.format(a.at.toDate())}` : ""}{a.message ? ` · ${a.message}` : ""}
                </li>
              );
            })}
            {alertsSnap.empty ? <li className="muted">None yet.</li> : null}
          </ul>
        </section>
        <section className="card side stack">
          <h2>Public totals</h2>
          <p className="small muted" style={{ margin: 0 }}>
            {summary?.updatedAt ? `Last updated: ${fmt.format(summary.updatedAt)}` : "Not computed yet"}. They update after each finished or failed print and every morning.
          </p>
          <ActionForm action={recomputeSummary} submit="Update now" button="btn-outline btn-sm" />
        </section>
      </div>
    </div>
  );
}
