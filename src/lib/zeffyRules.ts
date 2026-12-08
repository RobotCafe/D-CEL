// Reading Zeffy payments. Zeffy's public API is in beta and its docs do not
// list every field name, so this reads the names its API and connector use
// (amount in cents, buyer, campaign_id, refund_status...) and a few likely
// alternatives, and never guesses an amount or email it cannot find.

export interface ZeffyPayment {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  refundStatus: "none" | "partial" | "full";
  email: string | null;
  name: string | null;
  contactId: string | null;
  campaignId: string | null;
  method: string | null;
  created: number | null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const str = (...vs: unknown[]) => {
  for (const v of vs) if (typeof v === "string" && v.trim()) return v.trim();
  return null;
};

/** The payment object inside a webhook body or an API response. */
export function paymentObject(body: unknown): Obj {
  const b = obj(body);
  const data = obj(b.data);
  for (const c of [obj(data.object), obj(data.payment), data, obj(b.payment), obj(b.object), b]) {
    if (typeof c.id === "string" && ("amount" in c || "buyer" in c || "campaign_id" in c)) return c;
  }
  return obj(data.object ?? data.payment ?? b.payment ?? b);
}

export function normalisePayment(raw: unknown): ZeffyPayment | null {
  const p = obj(raw);
  const id = str(p.id);
  const amount = Number(p.amount ?? p.amount_cents);
  if (!id || !Number.isFinite(amount)) return null;
  const buyer = obj(p.buyer ?? p.contact ?? p.payer);
  const first = str(buyer.first_name, buyer.firstName);
  const last = str(buyer.last_name, buyer.lastName);
  const refund = str(p.refund_status) ?? "none";
  const created = Number(p.created ?? p.created_at);
  return {
    id,
    amountCents: Math.round(amount),
    currency: (str(p.currency) ?? "cad").toLowerCase(),
    status: str(p.status) ?? "succeeded",
    refundStatus: refund === "full" || refund === "partial" ? refund : "none",
    email: str(buyer.email, p.email, p.buyer_email)?.toLowerCase() ?? null,
    name: str(buyer.name, [first, last].filter(Boolean).join(" ")),
    contactId: str(buyer.id, p.contact_id, typeof p.contact === "string" ? p.contact : null),
    campaignId: str(p.campaign_id, obj(p.campaign).id, typeof p.campaign === "string" ? p.campaign : null),
    method: str(p.payment_method, obj(p.payment_method).type),
    created: Number.isFinite(created) ? (created > 1e12 ? Math.round(created / 1000) : created) : null,
  };
}

/** Membership tier from the settings list ("Member: 20" lines) by amount paid. */
export function tierFor(amountCents: number, tiers: string[]): string | null {
  for (const line of tiers) {
    const m = /^(.+?)\s*[:=]\s*\$?\s*([\d.]+)\s*$/.exec(line.trim());
    if (m && Math.round(Number(m[2]) * 100) === amountCents) return m[1].trim();
  }
  return null;
}
