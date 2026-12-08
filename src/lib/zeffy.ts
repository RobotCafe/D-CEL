import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db, env } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { normaliseEmail } from "@/lib/members";
import { addDays, localDate, paymentStatus, type PaymentMethod } from "@/lib/queueRules";
import { normalisePayment, tierFor, type ZeffyPayment } from "@/lib/zeffyRules";
import { emailMember, jobPayments, jobsCol } from "@/lib/jobs";
import { setStatus } from "@/lib/requests";
import { sendPartnerEvent } from "@/lib/partner";

// Zeffy: the club's membership campaign and the print-cost form. Every payment
// is fetched back from Zeffy's API before it is trusted, so a forged webhook
// cannot create a membership or mark a job paid. Each payment is handled once
// (zeffyPayments/<payment id>) and kept on the member's record in Montreal.

const API = "https://api.zeffy.com/api/v1";
const SYSTEM = { uid: "zeffy", name: "Zeffy" };

export function zeffyConfigured() {
  return !!env("ZEFFY_API_KEY");
}

async function api(path: string) {
  const key = env("ZEFFY_API_KEY");
  if (!key) throw new Error("ZEFFY_API_KEY is not set.");
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Zeffy API ${res.status}`);
  return res.json();
}

/** One payment, straight from Zeffy. Falls back to the recent list if the single-payment path differs. */
export async function fetchPayment(id: string): Promise<ZeffyPayment | null> {
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return null;
  const one = await api(`/payments/${encodeURIComponent(id)}`).catch(() => null);
  const direct = normalisePayment(one?.data ?? one);
  if (direct?.id === id) return direct;
  const list = await recentPayments(14);
  return list.find((p) => p.id === id) ?? null;
}

/** Payments from the last few days (for the sync button and the fallback above). */
export async function recentPayments(days: number): Promise<ZeffyPayment[]> {
  const since = Math.floor(Date.now() / 1000) - days * 86400;
  const out: ZeffyPayment[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ limit: "100", "created[gte]": String(since), ...(cursor ? { starting_after: cursor } : {}) });
    const body = await api(`/payments?${q}`);
    const items: unknown[] = Array.isArray(body?.data) ? body.data : [];
    for (const it of items) {
      const p = normalisePayment(it);
      if (p) out.push(p);
    }
    if (!body?.has_more || !body?.next_cursor) break;
    cursor = String(body.next_cursor);
  }
  return out;
}

async function memberByEmail(email: string | null) {
  if (!email) return null;
  const snap = await db().collection("members").where("email", "==", normaliseEmail(email)).limit(1).get();
  return snap.empty || snap.docs[0].data().deleted ? null : snap.docs[0];
}

export type Outcome = { result: string; flag: string | null; member: string | null; job: string | null };

/**
 * Handles one verified payment: membership, print cost, or other. Safe to call
 * again for the same payment; it then only notes a new refund.
 */
export async function handlePayment(p: ZeffyPayment, source: "webhook" | "sync"): Promise<Outcome> {
  const s = await getSettings();
  const ref = db().collection("zeffyPayments").doc(p.id);
  // Claim the payment first, so two deliveries of the same webhook cannot both act on it.
  let claimed = true;
  await ref.create({ paymentId: p.id, processing: true, at: FieldValue.serverTimestamp() }).catch(() => (claimed = false));
  const seen = claimed ? null : await ref.get();
  const kind = p.campaignId && p.campaignId === s.zeffyPrintCostCampaignId ? "print" : p.campaignId && p.campaignId === s.zeffyMembershipCampaignId ? "membership" : "other";

  if (seen) {
    const before = seen.data() ?? {};
    if (p.refundStatus !== "none" && before.refundStatus !== p.refundStatus) {
      await ref.update({ refundStatus: p.refundStatus, flag: `refund (${p.refundStatus})`, flaggedAt: FieldValue.serverTimestamp() });
      if (before.job) await jobsCol().doc(before.job).update({ paymentFlag: "refunded" });
      return { result: "refund noted", flag: `refund (${p.refundStatus})`, member: before.member ?? null, job: before.job ?? null };
    }
    return { result: "already handled", flag: before.flag ?? null, member: before.member ?? null, job: before.job ?? null };
  }

  let outcome: Outcome;
  if (p.status !== "succeeded") outcome = { result: `not succeeded (${p.status})`, flag: null, member: null, job: null };
  else if (kind === "membership") outcome = await applyMembership(p, s);
  else if (kind === "print") outcome = await matchJob(p, s);
  else {
    const m = await memberByEmail(p.email);
    outcome = { result: "other campaign", flag: null, member: m?.id ?? null, job: null };
  }
  if (p.refundStatus !== "none") outcome.flag = `refund (${p.refundStatus})`;

  await ref.set({
    processing: false,
    paymentId: p.id,
    member: outcome.member,
    job: outcome.job,
    kind,
    amount: p.amountCents / 100,
    currency: p.currency,
    contactId: p.contactId,
    campaignId: p.campaignId,
    method: p.method,
    status: p.status,
    refundStatus: p.refundStatus,
    date: p.created ? localDate(new Date(p.created * 1000)) : localDate(new Date()),
    result: outcome.result,
    flag: outcome.flag,
    source,
    at: FieldValue.serverTimestamp(),
  });
  if (outcome.member && p.contactId) await db().collection("members").doc(outcome.member).update({ zeffyContactId: p.contactId }).catch(() => undefined);
  return outcome;
}

/** Creates or renews a membership, creating the member record if Zeffy is first. */
async function applyMembership(p: ZeffyPayment, s: Awaited<ReturnType<typeof getSettings>>): Promise<Outcome> {
  if (!p.email) return { result: "membership without an email", flag: "no email: record by hand", member: null, job: null };
  const tiers = Array.isArray(s.membershipTiers) ? s.membershipTiers : [];
  const tier = tierFor(p.amountCents, tiers) ?? "Member";
  const paidOn = p.created ? localDate(new Date(p.created * 1000)) : localDate(new Date());
  const id = await recordMembership({ email: p.email, name: p.name, tier, amount: p.amountCents / 100, method: p.method ?? "zeffy", paidOn, zeffyPaymentId: p.id, actor: SYSTEM }, s);
  const flag = tierFor(p.amountCents, tiers) ? null : `amount ${p.amountCents / 100} matches no tier`;
  return { result: `membership (${tier})`, flag, member: id, job: null };
}

/** Records a membership from Zeffy or by hand (cash, e-transfer). Returns the member id. */
export async function recordMembership(
  m: { email: string; name: string | null; tier: string; amount: number; method: string; paidOn: string; zeffyPaymentId: string | null; actor: { uid: string; name: string } },
  s: Awaited<ReturnType<typeof getSettings>>,
): Promise<string> {
  const email = normaliseEmail(m.email);
  let doc: FirebaseFirestore.DocumentSnapshot | null = await memberByEmail(email);
  if (!doc) {
    // The person joined through Zeffy before signing in: their record waits, and
    // links itself when they first sign in with this email.
    const ref = db().collection("members").doc();
    await ref.set({ authUids: [], email, name: m.name, roles: [], isMinor: null, agreed: {}, guardianConfirmed: {}, photoOptOut: false, ageGroup: null, createdFrom: "membership", createdAt: FieldValue.serverTimestamp() });
    doc = await ref.get();
  }
  const length = typeof s.membershipLengthDays === "number" ? s.membershipLengthDays : 365;
  const current = doc.data()?.membership;
  const base = current?.renewsOn && current.renewsOn > m.paidOn ? current.renewsOn : m.paidOn;
  const membership = { tier: m.tier, status: "active", since: current?.since ?? m.paidOn, renewsOn: addDays(base, length), lastPaidOn: m.paidOn, method: m.method };
  await doc.ref.update({ membership });
  await db().collection("memberships").add({ member: doc.id, memberName: m.name ?? email, ...membership, amount: m.amount, zeffyPaymentId: m.zeffyPaymentId, recordedBy: m.actor.uid, recordedByName: m.actor.name, at: FieldValue.serverTimestamp() });
  await sendPartnerEvent("membership.changed", { email, memberId: doc.id, membership });
  return doc.id;
}

/**
 * Matches a print-cost payment to the member's job waiting for payment, by the
 * email they used, the amount and the time. The job is marked paid only when the
 * amount equals the quote; anything else is flagged for the operator.
 */
async function matchJob(p: ZeffyPayment, s: Awaited<ReturnType<typeof getSettings>>): Promise<Outcome> {
  const m = await memberByEmail(p.email);
  if (!m) return { result: "no member with this email", flag: "unmatched: check by hand", member: null, job: null };
  const waiting = (await jobsCol().where("member", "==", m.id).where("status", "==", "sliced").get()).docs;
  const paidAt = (p.created ?? Date.now() / 1000) * 1000;
  const recent = waiting.filter((d) => {
    const at = d.data().createdAt;
    return !(at instanceof Timestamp) || at.toMillis() <= paidAt + 60_000;
  });
  const exact = recent.filter((d) => Math.round(Number(d.data().quote) * 100) === p.amountCents);
  const pick = exact.length ? exact.sort((a, b) => (b.data().createdAt?.toMillis?.() ?? 0) - (a.data().createdAt?.toMillis?.() ?? 0))[0] : recent.length === 1 ? recent[0] : null;
  if (!pick) {
    return { result: recent.length ? "several jobs, none at this amount" : "no job waiting for payment", flag: "unmatched: check by hand", member: m.id, job: null };
  }
  const job = pick.data();
  const prior = await jobPayments(pick.id);
  const received = p.amountCents / 100;
  const status = paymentStatus(Number(job.quote), [...prior.map((x) => ({ method: x.method, received: x.received })), { method: "qr" as PaymentMethod, received }]);
  await db().runTransaction(async (tx) => {
    const snap = await tx.get(pick.ref);
    if (snap.data()?.status !== "sliced") throw new Error("job moved on");
    tx.create(db().collection("payments").doc(), {
      job: pick.id,
      request: job.request,
      member: m.id,
      memberName: job.memberName,
      quote: job.quote,
      received,
      method: "qr",
      zeffyPaymentId: p.id,
      note: "Zeffy payment, matched automatically",
      date: localDate(new Date(paidAt)),
      recordedBy: SYSTEM.uid,
      recordedByName: SYSTEM.name,
      at: FieldValue.serverTimestamp(),
    });
    tx.update(pick.ref, { paid: status.paid, paymentFlag: status.flag, ...(status.paid ? { status: "queued", paidAt: FieldValue.serverTimestamp() } : {}) });
    if (status.paid) setStatus(tx, job.request, "sliced", "queued", SYSTEM);
  });
  if (status.paid) await emailMember(m.id, `Queued: ${job.title}`, ["Thank you. Your payment arrived and your print is in the queue."], job.request, s);
  return {
    result: status.paid ? "matched and paid" : "matched, amount short",
    flag: status.flag === "short" ? "amount short of the quote" : status.flag === "over" ? "amount over the quote" : null,
    member: m.id,
    job: pick.id,
  };
}

/** Stores a webhook event once (by event id), for the log and for idempotency. */
export async function logWebhookEvent(source: "zeffy" | "checkin", eventId: string, payload: unknown, signatureChecked: boolean) {
  const ref = db().collection("webhookEvents").doc(`${source}_${eventId}`.slice(0, 200));
  try {
    await ref.create({ source, eventId, payload: JSON.parse(JSON.stringify(payload ?? null)), signatureChecked, handled: null, receivedAt: FieldValue.serverTimestamp() });
    return { ref, duplicate: false };
  } catch {
    return { ref, duplicate: true };
  }
}

export const membershipActive = (m: { renewsOn?: string } | null | undefined) => !!m?.renewsOn && m.renewsOn >= localDate(new Date());
