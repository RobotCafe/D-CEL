import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, PRESETS, contrastChecks, contrastRatio, sanitizeTheme } from "./definitions";

describe("theme", () => {
  it("computes WCAG contrast", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("the default theme and every preset pass 4.5 to 1", () => {
    for (const t of [DEFAULT_THEME, ...Object.values(PRESETS).map((p) => sanitizeTheme({ ...DEFAULT_THEME, ...p }))]) {
      expect(contrastChecks(t).filter((c) => !c.passes)).toEqual([]);
    }
  });

  it("throws away unsafe or unknown values", () => {
    const t = sanitizeTheme({ background: "red; }", headingFont: "Comic Sans", radius: 999, logoUrl: "javascript:x" });
    expect(t.background).toBe(DEFAULT_THEME.background);
    expect(t.headingFont).toBe(DEFAULT_THEME.headingFont);
    expect(t.radius).toBe(DEFAULT_THEME.radius);
    expect(t.logoUrl).toBeNull();
  });
});
