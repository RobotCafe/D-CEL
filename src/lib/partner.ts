import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { db, env } from "@/lib/firebase/admin";
import { HEADER_SIGNATURE, HEADER_TIMESTAMP, signPartnerCall, verifyPartnerCall } from "@/lib/partnerSigning";

// The small signed API between D-CEL and the check-in app. No shared database:
// each call is signed with CHECKIN_APP_SECRET and a timestamp, and logged.

export function partnerSecret() {
  return env("CHECKIN_APP_SECRET") ?? "";
}

/** Verifies an incoming call and logs it. Returns the raw body when it is genuine. */
export async function verifyIncoming(req: Request, route: string): Promise<{ ok: true; body: string } | { ok: false; status: number; reason: string }> {
  const body = await req.text();
  const url = new URL(req.url);
  const v = verifyPartnerCall(partnerSecret(), {
    method: req.method,
    path: url.pathname + url.search,
    body,
    timestamp: req.headers.get(HEADER_TIMESTAMP),
    signature: req.headers.get(HEADER_SIGNATURE),
  });
  await db().collection("partnerCalls").add({ direction: "in", route, method: req.method, ok: v.ok, reason: v.ok ? null : v.reason, at: FieldValue.serverTimestamp() });
  return v.ok ? { ok: true, body } : { ok: false, status: v.reason === "not configured" ? 503 : 401, reason: v.reason };
}

/** Sends a signed event to the check-in app, if its address is set. Never throws. */
export async function sendPartnerEvent(type: string, data: Record<string, unknown>) {
  const target = env("CHECKIN_APP_WEBHOOK_URL");
  const secret = partnerSecret();
  if (!target || !secret) return;
  const body = JSON.stringify({ type, data, sentAt: new Date().toISOString() });
  let ok = false;
  try {
    const url = new URL(target);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...signPartnerCall(secret, "POST", url.pathname + url.search, body) }, body, signal: AbortSignal.timeout(5000) });
    ok = res.ok;
  } catch (err) {
    console.error("Check-in app event failed", err);
  }
  await db().collection("partnerCalls").add({ direction: "out", route: type, method: "POST", ok, at: FieldValue.serverTimestamp() }).catch(() => undefined);
}
