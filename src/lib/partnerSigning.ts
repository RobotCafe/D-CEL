// Signs and checks calls between D-CEL and the check-in app (both directions).
// Each call carries a timestamp and an HMAC-SHA256 of "timestamp.METHOD.path.body"
// with the shared secret, so a call cannot be forged, altered or replayed later.
// Node-only (uses node:crypto); no "server-only" so tests can import it.
import { createHmac, timingSafeEqual } from "node:crypto";

export const TOLERANCE_SECONDS = 300;
export const HEADER_TIMESTAMP = "x-dcel-timestamp";
export const HEADER_SIGNATURE = "x-dcel-signature";

export function signPartnerCall(secret: string, method: string, path: string, body: string, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${method.toUpperCase()}.${path}.${body}`).digest("hex");
  return { [HEADER_TIMESTAMP]: String(timestamp), [HEADER_SIGNATURE]: `v1=${signature}` };
}

export function verifyPartnerCall(
  secret: string,
  call: { method: string; path: string; body: string; timestamp: string | null; signature: string | null },
  now = Math.floor(Date.now() / 1000),
): { ok: true } | { ok: false; reason: string } {
  if (!secret || secret.length < 32) return { ok: false, reason: "not configured" };
  const ts = Number(call.timestamp);
  if (!call.timestamp || !Number.isInteger(ts)) return { ok: false, reason: "missing timestamp" };
  if (Math.abs(now - ts) > TOLERANCE_SECONDS) return { ok: false, reason: "timestamp too old or in the future" };
  const expected = Buffer.from(signPartnerCall(secret, call.method, call.path, call.body, ts)[HEADER_SIGNATURE]);
  const given = Buffer.from(call.signature ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: "bad signature" };
  return { ok: true };
}
