import { describe, expect, it } from "vitest";
import { normalisePayment, paymentObject, tierFor } from "./zeffyRules";

describe("Zeffy payments", () => {
  const api = { id: "8c1f", amount: 420, currency: "cad", status: "succeeded", refund_status: "none", buyer: { id: "c1", email: "Ana@Example.com", first_name: "Ana", last_name: "B" }, campaign_id: "camp", payment_method: "card", created: 1_800_000_000 };
  it("reads the API's payment fields (cents, buyer, campaign)", () => {
    expect(normalisePayment(api)).toEqual({ id: "8c1f", amountCents: 420, currency: "cad", status: "succeeded", refundStatus: "none", email: "ana@example.com", name: "Ana B", contactId: "c1", campaignId: "camp", method: "card", created: 1_800_000_000 });
  });
  it("finds the payment inside a webhook envelope", () => {
    expect(paymentObject({ type: "payment.completed", created: 1, data: { object: api } }).id).toBe("8c1f");
    expect(paymentObject({ event: "payment.completed", payment: api }).id).toBe("8c1f");
  });
  it("refuses a payment without an id or amount", () => {
    expect(normalisePayment({ id: "x" })).toBeNull();
    expect(normalisePayment({ amount: 5 })).toBeNull();
  });
  it("reads refunds", () => expect(normalisePayment({ ...api, refund_status: "partial" })?.refundStatus).toBe("partial"));
});

describe("tierFor", () => {
  it("matches the amount to a tier line", () => {
    expect(tierFor(2000, ["Member: 20", "Family: $35"])).toBe("Member");
    expect(tierFor(3500, ["Member: 20", "Family: $35"])).toBe("Family");
    expect(tierFor(1000, ["Member: 20"])).toBeNull();
  });
});
