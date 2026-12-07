import { describe, expect, it } from "vitest";
import { AGREEMENTS, currentVersions, gateStatus, requiredVersions, type AgreementVersions } from "./agreements";

const v = currentVersions();
const allAgreed = { ...v };

function without<T extends object, K extends keyof T>(o: T, k: K): Omit<T, K> {
  const copy = { ...o };
  delete copy[k];
  return copy;
}

describe("agreement gate", () => {
  it("stops a brand-new member", () => {
    const s = gateStatus({}, v);
    expect(s.state).toBe("needs-agreement");
    if (s.state === "needs-agreement") expect(s.missing).toEqual(AGREEMENTS.map((a) => a.id));
  });

  it("stops a member who has not answered the age question", () => {
    expect(gateStatus({ agreed: allAgreed, isMinor: null }, v).state).toBe("needs-agreement");
  });

  it("lets an adult through once every agreement is accepted at its current version", () => {
    expect(gateStatus({ agreed: allAgreed, isMinor: false }, v).state).toBe("ok");
  });

  it("stops a member missing one agreement, and names it", () => {
    const rest = without(allAgreed, "photo");
    const s = gateStatus({ agreed: rest, isMinor: false }, v);
    expect(s).toEqual({ state: "needs-agreement", missing: ["photo"] });
  });

  it("returns the gate when a text's version changes", () => {
    const bumped: AgreementVersions = { ...v, terms: v.terms + 1 };
    const s = gateStatus({ agreed: allAgreed, isMinor: false }, bumped);
    expect(s).toEqual({ state: "needs-agreement", missing: ["terms"] });
  });

  it("holds a member under 18 until a guardian confirms every current version", () => {
    expect(gateStatus({ agreed: allAgreed, isMinor: true }, v).state).toBe("waiting-for-guardian");
    expect(gateStatus({ agreed: allAgreed, isMinor: true, guardianConfirmed: { ...v, privacy: 0 } }, v)).toEqual({
      state: "waiting-for-guardian",
      missing: ["privacy"],
    });
    expect(gateStatus({ agreed: allAgreed, isMinor: true, guardianConfirmed: allAgreed }, v).state).toBe("ok");
  });

  it("asks the guardian again when a text changes", () => {
    const bumped: AgreementVersions = { ...v, waiver: v.waiver + 1 };
    const m = { agreed: bumped, isMinor: true, guardianConfirmed: allAgreed };
    expect(gateStatus(m, bumped)).toEqual({ state: "waiting-for-guardian", missing: ["waiver"] });
  });

  it("does not require the photo release when the setting makes it optional", () => {
    const rest = without(allAgreed, "photo");
    expect(gateStatus({ agreed: rest, isMinor: false }, requiredVersions(false)).state).toBe("ok");
    expect(gateStatus({ agreed: rest, isMinor: false }, requiredVersions(true)).state).toBe("needs-agreement");
  });

  it("treats a missing member as not past the gate", () => {
    expect(gateStatus(null, v).state).toBe("needs-agreement");
  });
});
