import { PayQr } from "@/components/PayQr";
import Link from "next/link";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { materialOptions, requestsInStatus } from "@/lib/requests";
import { formatHours, formatMoney, purposeLabel } from "@/lib/requestRules";
import { PAYMENT_METHODS, localDate, queueOrder, showUpOk } from "@/lib/queueRules";
import { jobPayments, jobsInStatus } from "@/lib/jobs";
import { sessionDateLabel, sessionTimes, sessionTitle, sessionsOn } from "@/lib/sessions";
import { ActionForm } from "@/components/ActionForm";
import { printerStatuses, type PrinterStatus } from "@/lib/printers";
import { stateLabel } from "@/lib/bridgeRules";
import { clearAlerts } from "@/app/admin/printer-status/actions";
import { confirmRepair, failJob, finishJob, markCollected, recordPayment, sliceRequest, startJob, waiveShowUp } from "./actions";

export const metadata = { title: "Today" };

function NoPhoto({ optOut }: { optOut: boolean }) {
  return optOut ? <span className="pill warn">Please do not photograph me</span> : null;
}

/** Live line from the bridge for a printing job, when the report is recent. */
function LiveLine({ status, now }: { status: PrinterStatus | null; now: number }) {
  if (!status?.seenAt || now - status.seenAt.getTime() > 5 * 60_000) return <span className="small muted">No live status from this printer.</span>;
  return (
    <span className="small">
      {stateLabel(status.state)}
      {status.progress !== null ? ` · ${Math.round(status.progress * 100)}%` : ""}
      {status.timeLeftSec !== null ? ` · about ${Math.round(status.timeLeftSec / 60)} min left` : ""}
      {status.message ? ` · ${status.message}` : ""}
    </span>
  );
}

function FailForm({ jobId }: { jobId: string }) {
  return (
    <details>
      <summary className="small" style={{ cursor: "pointer" }}>Log a failed print</summary>
      <ActionForm action={failJob.bind(null, jobId)} submit="Save" button="btn-outline btn-sm ink">
        <label className="field">
          What happened (we learn from it)
          <select name="cause" required defaultValue="">
            <option value="" disabled>Choose…</option>
            <option value="machine">Machine fault (free reprint)</option>
            <option value="settings">Settings need a change (free reprint)</option>
            <option value="file">File needs a change (counts; member fixes it)</option>
          </select>
        </label>
        <label className="field">
          Note
          <input type="text" name="note" maxLength={1000} placeholder="Nozzle clog; overhang too steep…" />
        </label>
        <label className="field">
          Plastic used before it stopped (g)
          <input type="number" name="gramsUsed" min={0} max={10000} step="any" />
          <span className="hint">Optional. Counted in the plastic total and taken off stock. Leave blank if it never started.</span>
        </label>
      </ActionForm>
    </details>
  );
}

export default async function OperatorToday() {
  const nowDate = new Date();
  const now = nowDate.getTime();
  const today = localDate(nowDate);
  const [s, sessions, approved, jobs, ready, printersSnap, materials, doneJobs, statuses, alertsSnap] = await Promise.all([
    getSettings(),
    sessionsOn(today),
    requestsInStatus(["approved"]),
    jobsInStatus(["sliced", "queued", "printing"]),
    requestsInStatus(["ready"]),
    db().collection("printers").get(),
    materialOptions(),
    jobsInStatus(["done"]),
    printerStatuses(),
    db().collection("printerAlerts").where("seen", "==", false).limit(10).get(),
  ]);
  const memberIds = [...new Set([...approved.map((r) => r.member), ...jobs.map((j) => j.member)])];
  const members = new Map(
    (await Promise.all(memberIds.map((id) => db().collection("members").doc(id).get()))).map((d) => [d.id, d.data() ?? {}]),
  );
  const reqSnaps = new Map((await Promise.all(approved.map((r) => db().collection("requests").doc(r.id).get()))).map((d) => [d.id, d.data() ?? {}]));
  const rule = {
    enabled: s.showUpRuleEnabled !== false,
    window: s.showUpWindow === "period" ? ("period" as const) : ("same-day" as const),
    windowDays: typeof s.showUpWindowDays === "number" ? s.showUpWindowDays : null,
  };
  const canSlice = approved.filter((r) => showUpOk({ lastCheckIn: members.get(r.member)?.lastCheckIn ?? null, today, waived: !!reqSnaps.get(r.id)?.showUpWaiver }, rule));
  const waiting = approved.filter((r) => !canSlice.includes(r));
  const sliced = jobs.filter((j) => j.status === "sliced");
  const queued = queueOrder(jobs.filter((j) => j.status === "queued"));
  const printing = jobs.filter((j) => j.status === "printing");
  const printers = printersSnap.docs.filter((d) => d.data().active !== false).map((d) => ({ id: d.id, name: String(d.data().name ?? "Printer") }));
  const freePrinters = printers.filter((p) => !printing.some((j) => j.printerId === p.id));
  const payments = new Map(await Promise.all(sliced.map(async (j) => [j.id, await jobPayments(j.id)] as const)));
  const enabled = (s.paymentMethods ?? {}) as Record<string, boolean>;
  const methods = PAYMENT_METHODS.filter((m) => enabled[m.key] !== false);
  const needPhoto = doneJobs.filter((j) => !j.photoId).slice(0, 20);
  const optOut = (id: string) => !!members.get(id)?.photoOptOut;

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <div className="eyebrow">Operator · {sessionDateLabel(today)}</div>
        <h1>Today</h1>
        <p className="lead">
          {sessions.length ? sessions.map((x) => `${sessionTitle(x)}, ${sessionTimes(x)}`).join(" · ") : "No session scheduled today."}{" "}
          Loading is locked until payment, a bursary or a waiver is recorded.
        </p>
      </div>
      {alertsSnap.size ? (
        <div className="notice solid row" style={{ justifyContent: "space-between" }}>
          <span>{alertsSnap.docs.map((d) => `${d.data().printerName}: ${d.data().kind === "finished" ? "print finished" : "print stopped"}${d.data().title ? ` (${d.data().title})` : ""}`).join(" · ")}</span>
          <ActionForm action={clearAlerts} submit="Got it" button="btn-outline btn-sm" />
        </div>
      ) : null}

      <section className="card">
        <h2>1. Checked in: slice and price ({canSlice.length})</h2>
        <p className="small muted" style={{ margin: 0 }}>Enter the real figures from the slicer, purge waste included. The amount comes from the rate sheet in settings.</p>
        <ul className="list">
          {canSlice.map((r) => (
            <li key={r.id} className="stack" style={{ gap: 8 }}>
              <div className="row">
                <Link href={`/review/${r.id}`} style={{ fontWeight: 600 }}>{r.title}</Link>
                <span className="small muted">{r.memberName} · {purposeLabel(r.purpose)}</span>
                <NoPhoto optOut={optOut(r.member)} />
              </div>
              <div className="small muted">
                Member&apos;s estimate: {[r.estimateGrams !== null ? `${r.estimateGrams} g` : null, r.estimateHours !== null ? formatHours(r.estimateHours) : null].filter(Boolean).join(", ") || "none"}
                {r.materialLabel ? ` · ${r.materialLabel}` : ""}
              </div>
              <ActionForm action={sliceRequest.bind(null, r.id)} submit="Save figures" inline>
                <label className="field">Grams (with purge)<input type="number" name="grams" min={0} step="any" required style={{ width: 130 }} /></label>
                <label className="field">Hours<input type="number" name="hours" min={0} step="any" required style={{ width: 110 }} /></label>
                {materials.length ? (
                  <label className="field">Material
                    <select name="materialId" defaultValue={r.materialId ?? ""}>
                      <option value="">As requested</option>
                      {materials.map((m) => <option key={m.id} value={m.id} disabled={!m.inStock}>{m.label}{m.inStock ? "" : " (out)"}</option>)}
                    </select>
                  </label>
                ) : null}
              </ActionForm>
            </li>
          ))}
          {canSlice.length === 0 ? <li className="muted small">Nobody with an approved print has checked in yet.</li> : null}
        </ul>
      </section>

      <section className="card">
        <h2>2. Collect payment ({sliced.length})</h2>
        {typeof s.zeffyPrintCostFormUrl === "string" && s.zeffyPrintCostFormUrl ? (
          <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
            <p className="small" style={{ margin: 0, flex: 1, minWidth: 220 }}>Card tap: open the Zeffy app, choose the print-cost form, enter the amount. QR: the member scans this and enters the amount. Payments to the form with the member&apos;s email are matched to the job automatically; check the job shows paid before printing.</p>
            <PayQr url={s.zeffyPrintCostFormUrl} size={140} label="Print-cost form" />
          </div>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>The Zeffy print-cost form is not set in settings yet. Cash, bursary and waiver work without it.</p>
        )}
        <ul className="list">
          {sliced.map((j) => {
            const paid = payments.get(j.id) ?? [];
            return (
              <li key={j.id} className="stack" style={{ gap: 8 }}>
                <div className="row">
                  <strong>{j.title}</strong>
                  <span className="small muted">{j.memberName} · {j.grams} g, {formatHours(j.hours)}</span>
                  <span className="pill warn">Amount due {formatMoney(j.quote)}</span>
                  {j.paymentFlag === "short" ? <span className="pill danger">Short: check the amount</span> : null}
                </div>
                {paid.length ? (
                  <div className="small muted">Recorded so far: {paid.map((p) => `${PAYMENT_METHODS.find((m) => m.key === p.method)?.label} ${formatMoney(p.received)}`).join(", ")}</div>
                ) : null}
                <ActionForm action={recordPayment.bind(null, j.id)} submit="Record" inline>
                  <label className="field">Method
                    <select name="method" required defaultValue="">
                      <option value="" disabled>Choose…</option>
                      {methods.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                    </select>
                  </label>
                  <label className="field">Amount received<input type="number" name="received" min={0} step="0.01" style={{ width: 130 }} placeholder={j.quote.toFixed(2)} /></label>
                  <label className="field">Zeffy payment id<input type="text" name="zeffyPaymentId" style={{ width: 150 }} placeholder="If any" /></label>
                  <label className="field">Note<input type="text" name="note" maxLength={1000} placeholder="Required for bursary or waiver" /></label>
                </ActionForm>
              </li>
            );
          })}
          {sliced.length === 0 ? <li className="muted small">Nothing waiting for payment.</li> : null}
        </ul>
      </section>

      <section className="card">
        <h2>3. Queue: load and start ({queued.length})</h2>
        <p className="small muted" style={{ margin: 0 }}>Order: free reprints, then workshop, school or community, repair, personal; then earlier approval.</p>
        <ol className="stack" style={{ paddingLeft: 20, margin: 0, gap: 12 }}>
          {queued.map((j) => (
            <li key={j.id} className="stack" style={{ gap: 6 }}>
              <div className="row">
                <strong>{j.title}</strong>
                <span className="small muted">{purposeLabel(j.purpose)} · {formatHours(j.hours)} · {j.materialLabel || "material as requested"}</span>
                {j.reprint ? <span className="pill">Free reprint</span> : <span className="pill">Paid</span>}
                <NoPhoto optOut={optOut(j.member)} />
              </div>
              {freePrinters.length ? (
                <ActionForm action={startJob.bind(null, j.id)} submit="Mark started" inline>
                  <label className="field">Printer
                    <select name="printerId" required>{freePrinters.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  </label>
                </ActionForm>
              ) : (
                <span className="small muted">{printers.length ? "Every printer is busy." : "Add printers in Admin → Printers."}</span>
              )}
              <FailForm jobId={j.id} />
            </li>
          ))}
          {queued.length === 0 ? <li className="muted small" style={{ listStyle: "none" }}>The queue is empty.</li> : null}
        </ol>
      </section>

      <section className="card">
        <h2>4. Printing ({printing.length})</h2>
        <ul className="list">
          {printing.map((j) => (
            <li key={j.id} className="stack" style={{ gap: 6 }}>
              <div className="row">
                <strong>{j.title}</strong>
                <span className="small muted">{j.printerName} · sliced {j.grams} g, {formatHours(j.hours)}</span>
                <NoPhoto optOut={optOut(j.member)} />
              </div>
              <LiveLine status={j.printerId ? statuses.get(j.printerId) ?? null : null} now={now} />
              <ActionForm action={finishJob.bind(null, j.id)} submit="Mark done" inline>
                <label className="field">Grams used<input type="number" name="grams" min={0} step="any" defaultValue={j.grams} required style={{ width: 120 }} /></label>
                <label className="field">Hours<input type="number" name="hours" min={0} step="any" defaultValue={j.hours} required style={{ width: 100 }} /></label>
              </ActionForm>
              <span className="hint small">If the printer reports the filament it used, that figure counts and yours is kept beside it.</span>
              <FailForm jobId={j.id} />
            </li>
          ))}
          {printing.length === 0 ? <li className="muted small">Nothing printing.</li> : null}
        </ul>
      </section>

      <div className="grid">
        <section className="card main">
          <h2>Ready to collect ({ready.length})</h2>
          <ul className="list">
            {ready.map((r) => (
              <li key={r.id} className="row" style={{ justifyContent: "space-between" }}>
                <span><strong>{r.title}</strong> <span className="small muted">{r.memberName}</span></span>
                <span className="row" style={{ gap: 8 }}>
                  {r.purpose === "repair" && !r.repairConfirmed ? (
                    <ActionForm action={confirmRepair.bind(null, r.id)} submit="Confirm it fixed something" button="btn-quiet btn-sm" />
                  ) : null}
                  <ActionForm action={markCollected.bind(null, r.id)} submit="Mark collected" button="btn-outline btn-sm" />
                </span>
              </li>
            ))}
            {ready.length === 0 ? <li className="muted small">Nothing waiting.</li> : null}
          </ul>
        </section>
        <section className="card side">
          <h2>Photos to take</h2>
          <ul className="list small">
            {needPhoto.map((j) => (
              <li key={j.id}><Link href={`/operator/jobs/${j.id}/photo`}>{j.title}</Link>{j.photoSkipped ? " (skipped)" : ""}</li>
            ))}
            {needPhoto.length === 0 ? <li className="muted">None.</li> : null}
          </ul>
        </section>
      </div>

      <section className="card">
        <h2>Approved, waiting for check-in ({waiting.length})</h2>
        <ul className="list small">
          {waiting.map((r) => (
            <li key={r.id}><strong>{r.title}</strong> <span className="muted">{r.memberName}</span></li>
          ))}
          {waiting.length === 0 ? <li className="muted">None.</li> : null}
        </ul>
        {waiting.length && s.showUpWaivable !== false ? (
          <details>
            <summary className="small" style={{ cursor: "pointer" }}>Waive the show-up rule for someone who could not attend</summary>
            <ActionForm action={waiveShowUp} submit="Record waiver" button="btn-outline btn-sm">
              <label className="field">Request
                <select name="requestId" required>{waiting.map((r) => <option key={r.id} value={r.id}>{r.title} ({r.memberName})</option>)}</select>
              </label>
              <label className="field">Note (required)<input type="text" name="note" required maxLength={1000} /></label>
            </ActionForm>
          </details>
        ) : null}
      </section>
    </div>
  );
}
