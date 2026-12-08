import { stateLabel } from "@/lib/bridgeRules";
import type { PrinterStatus } from "@/lib/printers";
import { TIME_ZONE } from "@/lib/queueRules";

const timeFmt = new Intl.DateTimeFormat("en-CA", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE });
const LIVE_MS = 5 * 60_000;

/**
 * One printer: live status from the bridge when it is recent, otherwise the
 * operator's record (started at, sliced hours). `detail` adds temperatures,
 * power and last-seen for staff. Public use shows the project title only.
 */
export function PrinterCard({
  name,
  status,
  job,
  now,
  detail = false,
}: {
  name: string;
  status: PrinterStatus | null;
  job: { title: string; startedAt: Date | null; hours: number } | null;
  now: number;
  detail?: boolean;
}) {
  const live = !!status?.seenAt && now - status.seenAt.getTime() < LIVE_MS;
  const state = live ? status!.state : job ? "printing" : null;
  const progress = live && status!.progress !== null ? status!.progress : null;
  const ends = live && status!.timeLeftSec !== null && (status!.state === "printing" || status!.state === "paused")
    ? new Date(now + status!.timeLeftSec * 1000)
    : job?.startedAt ? new Date(job.startedAt.getTime() + job.hours * 3600000) : null;
  const label = state ? stateLabel(state) : "Idle";
  const pill = state === "error" || state === "offline" ? "pill danger" : state === "printing" ? "pill" : state === "paused" || state === "complete" || state === "cancelled" ? "pill warn" : "pill grey";
  return (
    <section className="card stack" style={{ flex: "1 1 280px", gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{name}</h2>
        <span className={pill}>{label}</span>
      </div>
      <div>{job ? job.title : state === "printing" ? "A print not started through the site" : "Ready for the next job"}</div>
      {progress !== null && (state === "printing" || state === "paused") ? (
        <div className="stack" style={{ gap: 4 }}>
          <div style={{ height: 8, borderRadius: 4, background: "var(--line)", overflow: "hidden" }} role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${name} progress`}>
            <div style={{ width: `${Math.round(progress * 100)}%`, height: "100%", background: "var(--accent)" }} />
          </div>
          <span className="small muted">{Math.round(progress * 100)}% done</span>
        </div>
      ) : null}
      <div className="small muted">
        {ends ? (ends.getTime() < now ? "Should be finishing any minute" : `${live ? "Finishes about" : "Estimated finish"} ${timeFmt.format(ends)}`) : "Free now"}
        {live ? " · live" : status ? " · live status not available, times are estimates" : ""}
      </div>
      {detail && status ? (
        <div className="small muted">
          {[
            status.temps.nozzle !== null ? `Nozzle ${Math.round(status.temps.nozzle)}°C` : null,
            status.temps.bed !== null ? `bed ${Math.round(status.temps.bed)}°C` : null,
            status.temps.chamber !== null ? `chamber ${Math.round(status.temps.chamber)}°C` : null,
            status.plug?.watts != null ? `${Math.round(status.plug.watts)} W` : null,
            status.fileName ? `file ${status.fileName}` : null,
          ].filter(Boolean).join(" · ")}
          {status.seenAt ? ` · last heard ${timeFmt.format(status.seenAt)}` : ""}
          {status.message ? <div>Printer says: {status.message}</div> : null}
        </div>
      ) : null}
    </section>
  );
}
