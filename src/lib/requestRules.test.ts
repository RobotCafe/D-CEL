import { describe, expect, it } from "vitest";
import { costEstimate, fileFormat, fitsAnyPrinter, fitsBuildVolume, formatHours, reviewOutcome } from "./requestRules";

describe("costEstimate", () => {
  const rates = { ratePerGram: 0.05, ratePerHour: 0.5, recoveryLineAmount: null };
  it("is grams times rate plus hours times rate", () => {
    expect(costEstimate(rates, 40, 2)).toBe(3);
  });
  it("adds the recovery line when adopted", () => {
    expect(costEstimate({ ...rates, recoveryLineAmount: 0.25 }, 40, 2)).toBe(3.25);
  });
  it("is unknown until the board sets the rates it needs", () => {
    expect(costEstimate({ ratePerGram: null, ratePerHour: null, recoveryLineAmount: null }, 40, 2)).toBeNull();
    expect(costEstimate({ ...rates, ratePerHour: null }, 40, 2)).toBeNull();
    expect(costEstimate({ ...rates, ratePerHour: null }, 40, null)).toBe(2);
  });
  it("is unknown without an estimate", () => {
    expect(costEstimate(rates, null, null)).toBeNull();
  });
});

describe("fitsBuildVolume", () => {
  const v = { x: 300, y: 250, z: 300 };
  it("fits when every side fits", () => expect(fitsBuildVolume({ x: 64, y: 38, z: 22 }, v)).toBe(true));
  it("allows turning the part on the bed", () => expect(fitsBuildVolume({ x: 240, y: 290, z: 10 }, v)).toBe(true));
  it("does not fit when too tall", () => expect(fitsBuildVolume({ x: 10, y: 10, z: 301 }, v)).toBe(false));
  it("cannot tell without a volume", () => expect(fitsBuildVolume({ x: 1, y: 1, z: 1 }, { x: null, y: 1, z: 1 })).toBeNull());
});

describe("fitsAnyPrinter", () => {
  const k2 = { x: 260, y: 260, z: 260 };
  const plus = { x: 350, y: 350, z: 350 };
  it("fits when one printer is big enough", () => expect(fitsAnyPrinter({ x: 300, y: 10, z: 10 }, [k2, plus])).toBe(true));
  it("does not fit when no printer is", () => expect(fitsAnyPrinter({ x: 400, y: 10, z: 10 }, [k2, plus])).toBe(false));
  it("cannot tell when no printer has a size", () => expect(fitsAnyPrinter({ x: 1, y: 1, z: 1 }, [{ x: null, y: null, z: null }])).toBeNull());
});

describe("reviewOutcome", () => {
  it("waits for enough approvals", () => {
    expect(reviewOutcome([], 1)).toBe("review");
    expect(reviewOutcome([{ by: "a", kind: "approve" }], 2)).toBe("review");
    expect(reviewOutcome([{ by: "a", kind: "approve" }, { by: "b", kind: "approve" }], 2)).toBe("approved");
  });
  it("counts one decision per committee member, the latest", () => {
    expect(reviewOutcome([{ by: "a", kind: "approve" }, { by: "a", kind: "approve" }], 2)).toBe("review");
    expect(reviewOutcome([{ by: "a", kind: "changes" }, { by: "a", kind: "approve" }], 1)).toBe("approved");
  });
  it("a decline or a request for changes takes effect at once", () => {
    expect(reviewOutcome([{ by: "a", kind: "approve" }, { by: "b", kind: "changes" }], 1)).toBe("changes");
    expect(reviewOutcome([{ by: "a", kind: "changes" }, { by: "b", kind: "decline" }], 1)).toBe("declined");
  });
});

describe("helpers", () => {
  it("accepts STL, 3MF and OBJ only", () => {
    expect(fileFormat("Bracket.STL")).toBe("stl");
    expect(fileFormat("part.3mf")).toBe("3mf");
    expect(fileFormat("part.step")).toBeNull();
  });
  it("formats print time", () => {
    expect(formatHours(2.1667)).toBe("2 h 10 min");
    expect(formatHours(1.999)).toBe("2 h");
    expect(formatHours(0.5)).toBe("30 min");
  });
});
