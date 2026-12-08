import { describe, expect, it } from "vitest";
import { HEADER_SIGNATURE, HEADER_TIMESTAMP, signPartnerCall, verifyPartnerCall } from "./partnerSigning";

const secret = "s".repeat(40);
const now = 1_800_000_000;

function call(overrides: Partial<{ method: string; path: string; body: string }> = {}, ts = now) {
  const base = { method: "POST", path: "/api/partner/check-ins", body: '{"email":"a@b.c"}', ...overrides };
  const h = signPartnerCall(secret, "POST", "/api/partner/check-ins", '{"email":"a@b.c"}', ts);
  return { ...base, timestamp: h[HEADER_TIMESTAMP], signature: h[HEADER_SIGNATURE] };
}

describe("partner signing", () => {
  it("accepts a correctly signed, fresh call", () => expect(verifyPartnerCall(secret, call(), now).ok).toBe(true));
  it("refuses a changed body or path", () => {
    expect(verifyPartnerCall(secret, call({ body: '{"email":"x@y.z"}' }), now).ok).toBe(false);
    expect(verifyPartnerCall(secret, call({ path: "/api/partner/members" }), now).ok).toBe(false);
  });
  it("refuses an old call (replay)", () => expect(verifyPartnerCall(secret, call({}, now - 301), now).ok).toBe(false));
  it("refuses the wrong secret and an unset one", () => {
    expect(verifyPartnerCall("t".repeat(40), call(), now).ok).toBe(false);
    expect(verifyPartnerCall("", call(), now).ok).toBe(false);
  });
});
