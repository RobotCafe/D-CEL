import { describe, expect, it } from "vitest";
import { bridgeHealth, filamentGrams, gramsDiffer, kWhBetween, parseBridgeReport, printEnded, printerState } from "./bridgeRules";

describe("parseBridgeReport", () => {
  it("reads a good report and drops bad values", () => {
    const r = parseBridgeReport({
      bridgeId: "space-pi",
      version: "1.0",
      printers: [
        { printerId: "abc123", state: "printing", progress: 0.42, timeLeftSec: 3600, fileName: "bracket.gcode", temps: { nozzle: 220, bed: 60, chamber: "x" }, plug: { watts: 180, totalKwh: 12.5 } },
        { printerId: "bad id!", state: "printing" },
        { printerId: "def456", state: "weird", progress: 7 },
      ],
    });
    expect(r?.printers).toHaveLength(2);
    expect(r?.printers[0]).toMatchObject({ state: "printing", progress: 0.42, temps: { nozzle: 220, bed: 60, chamber: null }, plug: { watts: 180, totalKwh: 12.5 } });
    expect(r?.printers[1]).toMatchObject({ state: "unknown", progress: null });
  });
  it("refuses a report without a bridge id or printers list", () => {
    expect(parseBridgeReport({ printers: [] })).toBeNull();
    expect(parseBridgeReport({ bridgeId: "x" })).toBeNull();
    expect(parseBridgeReport({ bridgeId: "x", printers: Array(21).fill({}) })).toBeNull();
  });
});

describe("filamentGrams", () => {
  it("converts 1 m of 1.75 mm PLA to about 3 g", () => {
    expect(filamentGrams(1000, 1.75, 1.24)).toBeCloseTo(3.0, 1);
  });
  it("refuses impossible inputs", () => {
    expect(filamentGrams(1000, 0, 1.24)).toBeNull();
    expect(filamentGrams(-1, 1.75, 1.24)).toBeNull();
  });
});

describe("kWhBetween", () => {
  it("subtracts readings", () => expect(kWhBetween(10.2, 11.05)).toBe(0.85));
  it("ignores a reset plug or missing readings", () => {
    expect(kWhBetween(10, 2)).toBeNull();
    expect(kWhBetween(null, 2)).toBeNull();
  });
});

describe("gramsDiffer", () => {
  it("flags a large difference only", () => {
    expect(gramsDiffer(100, 110)).toBe(false);
    expect(gramsDiffer(100, 140)).toBe(true);
  });
});

describe("bridgeHealth", () => {
  const now = 1_000_000_000;
  it("grades how recently the bridge was heard from", () => {
    expect(bridgeHealth(null, now)).toBe("never");
    expect(bridgeHealth(now - 60_000, now)).toBe("online");
    expect(bridgeHealth(now - 300_000, now)).toBe("late");
    expect(bridgeHealth(now - 3_600_000, now)).toBe("offline");
  });
});

describe("printEnded", () => {
  it("notices a finished or failed print", () => {
    expect(printEnded("printing", "complete")).toBe("finished");
    expect(printEnded("paused", "cancelled")).toBe("failed");
    expect(printEnded("standby", "complete")).toBeNull();
    expect(printEnded("printing", "printing")).toBeNull();
  });
  it("maps unknown states", () => expect(printerState("PRINTING")).toBe("printing"));
});
