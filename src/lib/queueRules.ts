// Sessions, the show-up rule, the queue, allowances, payments and the hold.
// Pure module: safe for client, server and tests. Numbers come from settings.

import { PURPOSES } from "./requestRules";

export const TIME_ZONE = "America/Vancouver";

/** The calendar date (YYYY-MM-DD) of a moment, on Denman Island. */
export function localDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Whole days from date a to date b (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
}

export function weekday(date: string): string {
  return new Intl.DateTimeFormat("en-CA", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export interface ShowUpSettings {
  enabled: boolean;
  window: "same-day" | "period";
  windowDays: number | null;
}

/**
 * Whether an approved request may join the queue today. The member must have
 * checked in at a session the same day (or within the set period), unless the
 * rule is switched off or was waived with a note.
 */
export function showUpOk(opts: { lastCheckIn: string | null; today: string; waived: boolean }, s: ShowUpSettings): boolean {
  if (!s.enabled || opts.waived) return true;
  if (!opts.lastCheckIn) return false;
  const ago = daysBetween(opts.lastCheckIn, opts.today);
  if (ago < 0) return false;
  if (s.window === "period") return ago < Math.max(1, s.windowDays ?? 1);
  return ago === 0;
}

export interface QueueJob {
  id: string;
  purpose: string;
  /** Approval time in ms; earlier comes first within a purpose. */
  approvedAt: number;
  /** A free reprint after a machine fault goes to the front. */
  reprint: boolean;
  hours: number;
}

const priority = (p: string) => PURPOSES.find((x) => x.key === p)?.priority ?? 9;

/** Queue order: free reprints first, then purpose priority, then earlier approval. */
export function queueOrder<T extends QueueJob>(jobs: T[]): T[] {
  return [...jobs].sort(
    (a, b) => Number(b.reprint) - Number(a.reprint) || priority(a.purpose) - priority(b.purpose) || a.approvedAt - b.approvedAt,
  );
}

export interface BatchSession {
  id: string;
  label: string;
  /** Print-hours this session can take (hours open × active printers). */
  capacityHours: number;
}

/**
 * Splits the ordered queue into session batches ("Wednesday's batch"...).
 * Jobs fill each session's print-hours in order; a job never skips ahead of
 * an earlier one. Jobs beyond the listed sessions go in "later".
 */
export function batchJobs<T extends QueueJob>(ordered: T[], sessions: BatchSession[]) {
  const batches = sessions.map((s) => ({ session: s, jobs: [] as T[], hours: 0 }));
  const later: T[] = [];
  let i = 0;
  for (const job of ordered) {
    while (i < batches.length && batches[i].hours > 0 && batches[i].hours + job.hours > batches[i].session.capacityHours) i++;
    if (i >= batches.length) {
      later.push(job);
      continue;
    }
    batches[i].jobs.push(job);
    batches[i].hours += job.hours;
  }
  return { batches, later };
}

/** Allowance used this month: personal jobs that count (machine faults never do). */
export function allowanceUsed(jobs: { purpose: string; month: string; grams: number; hours: number; counts: boolean }[], month: string) {
  return jobs
    .filter((j) => j.purpose === "personal" && j.month === month && j.counts)
    .reduce((t, j) => ({ grams: t.grams + j.grams, hours: t.hours + j.hours }), { grams: 0, hours: 0 });
}

export type PaymentMethod = "cardTap" | "qr" | "cash" | "bursary" | "waiver";

export const PAYMENT_METHODS: { key: PaymentMethod; label: string }[] = [
  { key: "cardTap", label: "Card tap" },
  { key: "qr", label: "QR on own phone" },
  { key: "cash", label: "Cash" },
  { key: "bursary", label: "Bursary" },
  { key: "waiver", label: "Waiver" },
];

/**
 * Whether a job is paid. A bursary or waiver covers it. Otherwise the amounts
 * received must reach the quote; any difference from the quote is flagged for
 * the operator rather than quietly accepted.
 */
export function paymentStatus(quote: number, payments: { method: PaymentMethod; received: number }[]) {
  if (quote <= 0) return { paid: true, flag: null as null | "short" | "over", received: 0 };
  if (payments.some((p) => p.method === "bursary" || p.method === "waiver")) return { paid: true, flag: null, received: 0 };
  const received = Math.round(payments.reduce((t, p) => t + p.received, 0) * 100) / 100;
  if (payments.length === 0) return { paid: false, flag: null, received };
  if (Math.abs(received - quote) < 0.005) return { paid: true, flag: null, received };
  return received < quote ? { paid: false, flag: "short" as const, received } : { paid: true, flag: "over" as const, received };
}

/** The day parts are released if not collected. */
export function holdEnds(readyDate: string, holdDays: number): string {
  return addDays(readyDate, Math.max(0, holdDays));
}
