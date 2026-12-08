import { describe, expect, it } from "vitest";
import { impactTotals, inRange, splitAttendance, splitJobs, toCsv, type ImpactJob } from "./impactRules";

const job = (o: Partial<ImpactJob>): ImpactJob => ({ status: "done", purpose: "personal", grams: 100, hours: 2, kWh: 0.3, kWhEstimated: false, date: "2026-12-01", programId: null, ageGroup: null, ...o });
const rates = { ratePerGram: 0.05, ratePerHour: 0.5, recoveryLineAmount: 1 };

describe("impactTotals", () => {
  it("counts failed prints in plastic but not in prints or hours", () => {
    const t = impactTotals([job({}), job({ status: "failed", grams: 40, hours: 1 }), job({ status: "queued" })], [], 0, rates);
    expect(t.printsDone).toBe(1);
    expect(t.printsFailed).toBe(1);
    expect(t.plasticKg).toBe(0.14);
    expect(t.printHours).toBe(2);
    // 100 g × 0.05 + 2 h × 0.5 + 40 g × 0.05; the recovery line is not a running cost
    expect(t.costToRun).toBe(8);
  });
  it("labels kWh as an estimate when any part is estimated or missing", () => {
    expect(impactTotals([job({})], [], 0, rates).kWhEstimated).toBe(false);
    expect(impactTotals([job({}), job({ kWhEstimated: true })], [], 0, rates).kWhEstimated).toBe(true);
    expect(impactTotals([job({}), job({ kWh: null })], [], 0, rates).kWhEstimated).toBe(true);
    expect(impactTotals([job({ kWh: null })], [], 0, rates).kWh).toBeNull();
  });
  it("separates fees paid from bursaries", () => {
    const t = impactTotals([], [{ method: "cash", received: 5, date: null }, { method: "qr", received: 3.5, date: null }, { method: "bursary", received: 4, date: null }, { method: "waiver", received: 0, date: null }], 2, rates);
    expect(t.recovered).toBe(8.5);
    expect(t.coveredByBursary).toBe(4);
    expect(t.confirmedRepairs).toBe(2);
  });
  it("has no cost when the board has not set rates", () => {
    expect(impactTotals([job({})], [], 0, { ratePerGram: null, ratePerHour: null, recoveryLineAmount: null }).costToRun).toBeNull();
  });
  it("counts prints by purpose", () => {
    expect(impactTotals([job({ purpose: "repair" }), job({ purpose: "repair" }), job({})], [], 0, rates).byPurpose).toEqual({ repair: 2, personal: 1 });
  });
});

describe("report splits", () => {
  it("groups jobs by program", () => {
    const rows = splitJobs([job({ programId: "p1" }), job({ programId: "p1", status: "failed", grams: 10 }), job({})], "programId");
    expect(rows[0]).toMatchObject({ key: "p1", prints: 1, failed: 1, grams: 110 });
    expect(rows[1]).toMatchObject({ key: "none", prints: 1 });
  });
  it("counts visits and distinct people", () => {
    const rows = splitAttendance([{ member: "a", programId: null, ageGroup: "youth" }, { member: "a", programId: null, ageGroup: "youth" }, { member: "b", programId: null, ageGroup: "adult" }], "ageGroup");
    expect(rows).toEqual([{ key: "youth", visits: 2, people: 1 }, { key: "adult", visits: 1, people: 1 }]);
  });
  it("filters by date", () => {
    expect(inRange("2026-12-01", "2026-11-01", "2026-12-31")).toBe(true);
    expect(inRange(null, "2026-11-01", null)).toBe(false);
    expect(inRange(null, null, null)).toBe(true);
  });
});

describe("toCsv", () => {
  it("quotes commas and defuses formulas", () => {
    expect(toCsv([["a,b", 1, null], ["=SUM(A1)", "ok"]])).toBe('"a,b",1,\r\n"\'=SUM(A1)",ok');
  });
});
