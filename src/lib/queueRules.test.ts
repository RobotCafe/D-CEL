import { describe, expect, it } from "vitest";
import { allowanceUsed, batchJobs, holdEnds, localDate, paymentStatus, queueOrder, showUpOk } from "./queueRules";

describe("showUpOk (the show-up rule)", () => {
  const sameDay = { enabled: true, window: "same-day" as const, windowDays: null };
  it("needs a check-in the same day", () => {
    expect(showUpOk({ lastCheckIn: "2026-12-09", today: "2026-12-09", waived: false }, sameDay)).toBe(true);
    expect(showUpOk({ lastCheckIn: "2026-12-08", today: "2026-12-09", waived: false }, sameDay)).toBe(false);
    expect(showUpOk({ lastCheckIn: null, today: "2026-12-09", waived: false }, sameDay)).toBe(false);
  });
  it("can use a period instead", () => {
    const period = { enabled: true, window: "period" as const, windowDays: 7 };
    expect(showUpOk({ lastCheckIn: "2026-12-03", today: "2026-12-09", waived: false }, period)).toBe(true);
    expect(showUpOk({ lastCheckIn: "2026-12-02", today: "2026-12-09", waived: false }, period)).toBe(false);
  });
  it("is passed by a waiver or when switched off", () => {
    expect(showUpOk({ lastCheckIn: null, today: "2026-12-09", waived: true }, sameDay)).toBe(true);
    expect(showUpOk({ lastCheckIn: null, today: "2026-12-09", waived: false }, { ...sameDay, enabled: false })).toBe(true);
  });
});

describe("queueOrder", () => {
  const j = (id: string, purpose: string, approvedAt: number, reprint = false) => ({ id, purpose, approvedAt, reprint, hours: 1 });
  it("orders by purpose, then earlier approval", () => {
    const out = queueOrder([j("a", "personal", 1), j("b", "repair", 5), j("c", "workshop", 9), j("d", "repair", 2)]);
    expect(out.map((x) => x.id)).toEqual(["c", "d", "b", "a"]);
  });
  it("puts a free reprint at the front", () => {
    const out = queueOrder([j("a", "workshop", 1), j("b", "personal", 9, true)]);
    expect(out[0].id).toBe("b");
  });
});

describe("batchJobs", () => {
  const job = (id: string, hours: number) => ({ id, purpose: "repair", approvedAt: 0, reprint: false, hours });
  const sessions = [
    { id: "wed", label: "Wednesday", capacityHours: 6 },
    { id: "thu", label: "Thursday", capacityHours: 6 },
  ];
  it("fills sessions in order", () => {
    const { batches, later } = batchJobs([job("a", 4), job("b", 3), job("c", 2), job("d", 9)], sessions);
    expect(batches[0].jobs.map((x) => x.id)).toEqual(["a"]);
    expect(batches[1].jobs.map((x) => x.id)).toEqual(["b", "c"]);
    expect(later.map((x) => x.id)).toEqual(["d"]);
  });
  it("still places a job longer than a whole session", () => {
    const { batches } = batchJobs([job("long", 10)], sessions);
    expect(batches[0].jobs.map((x) => x.id)).toEqual(["long"]);
  });
});

describe("allowanceUsed", () => {
  it("counts personal jobs this month that count", () => {
    const used = allowanceUsed(
      [
        { purpose: "personal", month: "2026-12", grams: 40, hours: 2, counts: true },
        { purpose: "personal", month: "2026-12", grams: 30, hours: 1, counts: false },
        { purpose: "repair", month: "2026-12", grams: 99, hours: 9, counts: true },
        { purpose: "personal", month: "2026-11", grams: 50, hours: 5, counts: true },
      ],
      "2026-12",
    );
    expect(used).toEqual({ grams: 40, hours: 2 });
  });
});

describe("paymentStatus", () => {
  it("is paid when the amount equals the quote", () => {
    expect(paymentStatus(4.2, [{ method: "cash", received: 4.2 }])).toEqual({ paid: true, flag: null, received: 4.2 });
  });
  it("flags a short payment and does not mark it paid", () => {
    expect(paymentStatus(4.2, [{ method: "qr", received: 4 }])).toMatchObject({ paid: false, flag: "short" });
  });
  it("flags an overpayment", () => {
    expect(paymentStatus(4.2, [{ method: "qr", received: 5 }])).toMatchObject({ paid: true, flag: "over" });
  });
  it("is covered by a bursary or waiver, and a zero amount needs nothing", () => {
    expect(paymentStatus(4.2, [{ method: "bursary", received: 0 }]).paid).toBe(true);
    expect(paymentStatus(0, []).paid).toBe(true);
    expect(paymentStatus(4.2, []).paid).toBe(false);
  });
});

describe("dates", () => {
  it("uses Denman Island's date", () => {
    expect(localDate(new Date("2026-12-10T05:00:00Z"))).toBe("2026-12-09");
  });
  it("adds the hold period", () => {
    expect(holdEnds("2026-12-30", 7)).toBe("2027-01-06");
  });
});
