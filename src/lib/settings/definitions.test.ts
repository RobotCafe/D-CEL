import { describe, expect, it } from "vitest";
import { SETTINGS, SETTINGS_BY_KEY, defaultSettings, formatSettingValue, parseSettingInput } from "./definitions";

describe("settings", () => {
  it("has unique keys", () => {
    expect(new Set(SETTINGS.map((s) => s.key)).size).toBe(SETTINGS.length);
  });

  it("uses the confirmed starting values from the brief", () => {
    const d = defaultSettings();
    expect(d.activeJobsPerMember).toBe(2);
    expect(d.approvalsPerRequest).toBe(1);
    expect(d.signInMethod).toBe("emailLink");
    expect(d.addPrinterWaitThresholdSessions).toBe(2);
    expect(d.holdPeriodDays).toBe(7);
    expect(d.dataRequestResponseDays).toBe(30);
    expect(d.ratePerGram).toBeNull();
    expect(d.pilotFee).toBe(0);
  });

  it("reads a blank number as not set", () => {
    expect(parseSettingInput(SETTINGS_BY_KEY.monthlyAllowanceGrams, "")).toBeNull();
    expect(parseSettingInput(SETTINGS_BY_KEY.monthlyAllowanceGrams, " 160 ")).toBe(160);
  });

  it("refuses bad numbers and values below the minimum", () => {
    expect(() => parseSettingInput(SETTINGS_BY_KEY.activeJobsPerMember, "two")).toThrow();
    expect(() => parseSettingInput(SETTINGS_BY_KEY.approvalsPerRequest, "0")).toThrow();
    expect(() => parseSettingInput(SETTINGS_BY_KEY.ratePerGram, "-1")).toThrow();
  });

  it("only accepts listed options and real web addresses", () => {
    expect(parseSettingInput(SETTINGS_BY_KEY.signInMethod, "password")).toBe("password");
    expect(() => parseSettingInput(SETTINGS_BY_KEY.signInMethod, "magic")).toThrow();
    expect(() => parseSettingInput(SETTINGS_BY_KEY.zeffyPrintCostFormUrl, "javascript:alert(1)")).toThrow();
    expect(parseSettingInput(SETTINGS_BY_KEY.zeffyPrintCostFormUrl, "https://www.zeffy.com/x")).toBe("https://www.zeffy.com/x");
  });

  it("parses lists and switches", () => {
    expect(parseSettingInput(SETTINGS_BY_KEY.prohibitedPrints, "a\n\n b \r\nc")).toEqual(["a", "b", "c"]);
    expect(parseSettingInput(SETTINGS_BY_KEY.paymentMethods, ["cash", "qr"])).toEqual({
      cardTap: false, qr: true, cash: true, bursary: false, waiver: false,
    });
  });

  it("formats values for the change log", () => {
    expect(formatSettingValue(SETTINGS_BY_KEY.ratePerGram, null)).toBe("blank");
    expect(formatSettingValue(SETTINGS_BY_KEY.holdPeriodDays, 7)).toBe("7 days");
    expect(formatSettingValue(SETTINGS_BY_KEY.ratePerGram, 0.05)).toBe("$0.05 ($/g)");
    expect(formatSettingValue(SETTINGS_BY_KEY.uncollectedCountsAndCharged, true)).toBe("Yes");
  });
});
