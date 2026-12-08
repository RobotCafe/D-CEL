// Totals for the public impact figures and the funder reports. Pure: the
// server loads the records, these functions add them up. No names go in or out.

import { costEstimate, type Rates } from "./requestRules";

export interface ImpactJob {
  status: string; // done, failed, ...
  purpose: string;
  grams: number | null; // actual grams (failed prints included when recorded)
  hours: number | null;
  kWh: number | null;
  kWhEstimated: boolean;
  date: string | null; // YYYY-MM-DD the job ended
  programId: string | null;
  ageGroup: string | null;
}

export interface ImpactPayment {
  method: string;
  received: number;
  date: string | null;
}

export interface ImpactTotals {
  printsDone: number;
  printsFailed: number;
  plasticKg: number;
  printHours: number;
  kWh: number | null;
  kWhEstimated: boolean;
  costToRun: number | null;
  recovered: number;
  coveredByBursary: number;
  confirmedRepairs: number;
  byPurpose: Record<string, number>;
}

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;
const COVERED = ["bursary", "waiver", "waived"];

export function inRange(date: string | null, from: string | null, to: string | null) {
  if (!from && !to) return true;
  if (!date) return false;
  return (!from || date >= from) && (!to || date <= to);
}

export function impactTotals(jobs: ImpactJob[], payments: ImpactPayment[], confirmedRepairs: number, rates: Rates): ImpactTotals {
  const ended = jobs.filter((j) => j.status === "done" || j.status === "failed");
  const done = ended.filter((j) => j.status === "done");
  const grams = ended.reduce((a, j) => a + (j.grams ?? 0), 0);
  const hours = done.reduce((a, j) => a + (j.hours ?? 0), 0);
  const withKwh = done.filter((j) => typeof j.kWh === "number");
  let cost: number | null = 0;
  for (const j of ended) {
    const c = costEstimate({ ...rates, recoveryLineAmount: null }, j.grams ?? 0, j.status === "done" ? j.hours ?? 0 : 0);
    if (c === null) {
      cost = null;
      break;
    }
    cost += c;
  }
  const byPurpose: Record<string, number> = {};
  for (const j of done) byPurpose[j.purpose] = (byPurpose[j.purpose] ?? 0) + 1;
  return {
    printsDone: done.length,
    printsFailed: ended.length - done.length,
    plasticKg: round(grams / 1000, 2),
    printHours: round(hours, 1),
    kWh: withKwh.length ? round(withKwh.reduce((a, j) => a + (j.kWh ?? 0), 0), 1) : null,
    kWhEstimated: withKwh.length === 0 || withKwh.some((j) => j.kWhEstimated) || withKwh.length < done.length,
    costToRun: cost === null ? null : round(cost, 2),
    recovered: round(payments.filter((p) => !COVERED.includes(p.method)).reduce((a, p) => a + p.received, 0), 2),
    coveredByBursary: round(payments.filter((p) => p.method === "bursary").reduce((a, p) => a + p.received, 0), 2),
    confirmedRepairs,
    byPurpose,
  };
}

/** Rows for a funder report: one per value of `key`, never per person. */
export function splitJobs(jobs: ImpactJob[], key: "programId" | "ageGroup" | "purpose") {
  const rows = new Map<string, { prints: number; failed: number; grams: number; hours: number; kWh: number }>();
  for (const j of jobs) {
    if (j.status !== "done" && j.status !== "failed") continue;
    const k = j[key] ?? "none";
    const r = rows.get(k) ?? { prints: 0, failed: 0, grams: 0, hours: 0, kWh: 0 };
    if (j.status === "done") r.prints++;
    else r.failed++;
    r.grams += j.grams ?? 0;
    r.hours += j.status === "done" ? j.hours ?? 0 : 0;
    r.kWh += j.kWh ?? 0;
    rows.set(k, r);
  }
  return [...rows.entries()].map(([k, r]) => ({ key: k, ...r, grams: round(r.grams, 0), hours: round(r.hours, 1), kWh: round(r.kWh, 1) })).sort((a, b) => b.prints - a.prints);
}

/** Attendance for a funder report: check-ins and distinct people, by program or age group. */
export function splitAttendance(checkIns: { member: string; programId: string | null; ageGroup: string | null }[], key: "programId" | "ageGroup") {
  const rows = new Map<string, { visits: number; people: Set<string> }>();
  for (const c of checkIns) {
    const k = c[key] ?? "none";
    const r = rows.get(k) ?? { visits: 0, people: new Set<string>() };
    r.visits++;
    r.people.add(c.member);
    rows.set(k, r);
  }
  return [...rows.entries()].map(([k, r]) => ({ key: k, visits: r.visits, people: r.people.size })).sort((a, b) => b.visits - a.visits);
}

/** CSV with quoting, for the report exports. */
export function toCsv(rows: (string | number | null)[][]): string {
  return rows
    .map((r) => r.map((v) => (v === null ? "" : typeof v === "number" ? String(v) : /[",\n]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"` : v)).join(","))
    .join("\r\n");
}
