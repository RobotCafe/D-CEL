// Print requests: statuses, purposes and the rules that decide them.
// Pure module: safe for client, server and tests. Numbers come from settings.

export const REQUEST_STATUSES = [
  { key: "submitted", label: "Submitted", tone: "grey" },
  { key: "review", label: "Committee review", tone: "grey" },
  { key: "changes", label: "Changes requested", tone: "warn" },
  { key: "declined", label: "Declined", tone: "danger" },
  { key: "approved", label: "Approved, waiting for check-in", tone: "ok" },
  { key: "sliced", label: "Sliced, awaiting payment", tone: "warn" },
  { key: "queued", label: "Queued", tone: "ok" },
  { key: "printing", label: "Printing", tone: "ok" },
  { key: "failed", label: "Failed print", tone: "danger" },
  { key: "ready", label: "Ready to collect", tone: "ok" },
  { key: "collected", label: "Collected", tone: "grey" },
  { key: "released", label: "Released after hold", tone: "grey" },
  { key: "withdrawn", label: "Withdrawn", tone: "grey" },
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number]["key"];

export function statusInfo(s: string) {
  return REQUEST_STATUSES.find((x) => x.key === s) ?? { key: s, label: s, tone: "grey" as const };
}

/** Statuses where the committee still has something to do. */
export const OPEN_FOR_REVIEW: RequestStatus[] = ["submitted", "review"];
/** Statuses that are finished; anything else counts as active. */
export const CLOSED_STATUSES: RequestStatus[] = ["declined", "collected", "released", "withdrawn"];

/** Purpose priority: lower comes first in the queue. */
export const PURPOSES = [
  { key: "workshop", label: "Workshop project", priority: 1 },
  { key: "school", label: "School or community project", priority: 2 },
  { key: "repair", label: "Repair or useful household item", priority: 3 },
  { key: "personal", label: "Personal", priority: 4 },
] as const;

export type Purpose = (typeof PURPOSES)[number]["key"];

export function purposeLabel(p: string) {
  return PURPOSES.find((x) => x.key === p)?.label ?? p;
}

export function isPurpose(p: unknown): p is Purpose {
  return PURPOSES.some((x) => x.key === p);
}

export const FILE_FORMATS = ["stl", "3mf", "obj"] as const;
export type FileFormat = (typeof FILE_FORMATS)[number];

export function fileFormat(name: string): FileFormat | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  return (FILE_FORMATS as readonly string[]).includes(ext) ? (ext as FileFormat) : null;
}

export interface Rates {
  ratePerGram: number | null;
  ratePerHour: number | null;
  recoveryLineAmount: number | null;
}

/**
 * Estimated cost: grams × per-gram rate + hours × hourly rate, plus the
 * equipment recovery line if adopted. Null while the board has not set a rate
 * the estimate needs (the form then says so instead of guessing).
 */
export function costEstimate(rates: Rates, grams: number | null, hours: number | null): number | null {
  if (rates.ratePerGram === null && rates.ratePerHour === null) return null;
  if (grams === null && hours === null) return null;
  if (grams !== null && grams > 0 && rates.ratePerGram === null) return null;
  if (hours !== null && hours > 0 && rates.ratePerHour === null) return null;
  const total = (grams ?? 0) * (rates.ratePerGram ?? 0) + (hours ?? 0) * (rates.ratePerHour ?? 0) + (rates.recoveryLineAmount ?? 0);
  return Math.round(total * 100) / 100;
}

export type BuildVolume = { x: number | null; y: number | null; z: number | null };
export type Dimensions = { x: number; y: number; z: number };

/**
 * Whether a model fits the build volume. The model may be turned on the bed,
 * so the two footprint sides are compared in either order; height must fit as is.
 * Null when the volume is not set yet.
 */
export function fitsBuildVolume(d: Dimensions, v: BuildVolume): boolean | null {
  if (v.x === null || v.y === null || v.z === null) return null;
  const [a, b] = [d.x, d.y].sort((p, q) => q - p);
  const [c, e] = [v.x, v.y].sort((p, q) => q - p);
  return a <= c && b <= e && d.z <= v.z;
}

export type DecisionKind = "approve" | "changes" | "decline";

export interface Decision {
  by: string;
  kind: DecisionKind;
}

/**
 * The request's status after the committee's decisions in the current round
 * (one per committee member: the latest counts). A decline or a request for
 * changes takes effect at once and is always explained; approval needs the
 * number of approvals set in settings.
 */
export function reviewOutcome(decisions: Decision[], approvalsNeeded: number): "review" | "changes" | "declined" | "approved" {
  const latest = new Map<string, DecisionKind>();
  for (const d of decisions) latest.set(d.by, d.kind);
  const kinds = [...latest.values()];
  if (kinds.includes("decline")) return "declined";
  if (kinds.includes("changes")) return "changes";
  const approvals = kinds.filter((k) => k === "approve").length;
  return approvals >= Math.max(1, approvalsNeeded) ? "approved" : "review";
}

/**
 * Whether a model fits at least one printer. Printers without a full build
 * volume are skipped; null when no printer has one yet.
 */
export function fitsAnyPrinter(d: Dimensions, volumes: BuildVolume[]): boolean | null {
  const known = volumes.filter((v) => v.x !== null && v.y !== null && v.z !== null);
  if (known.length === 0) return null;
  return known.some((v) => fitsBuildVolume(d, v) === true);
}

export function formatMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return "";
  return `$${n.toFixed(2)}`;
}

export function formatHours(h: number | null | undefined): string {
  if (h === null || h === undefined) return "";
  const total = Math.round(h * 60);
  const whole = Math.floor(total / 60);
  const min = total % 60;
  if (whole === 0) return `${min} min`;
  return min ? `${whole} h ${min} min` : `${whole} h`;
}

export function formatDims(d: Dimensions | null | undefined): string {
  if (!d) return "";
  return `${d.x.toFixed(0)} × ${d.y.toFixed(0)} × ${d.z.toFixed(0)} mm`;
}
