import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Short signed tokens for links in emails (guardian confirmation).
// Format: base64url(payload).base64url(hmac). Signed with APP_SIGNING_SECRET.

function secret(): string {
  const s = process.env.APP_SIGNING_SECRET?.split(String.fromCharCode(0xfeff)).join("").trim();
  if (!s || s.length < 32) throw new Error("APP_SIGNING_SECRET must be set to at least 32 characters.");
  return s;
}

function sign(data: string) {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}

export function makeToken(payload: Record<string, unknown>, ttlSeconds: number): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function readToken<T extends Record<string, unknown>>(token: string): T | null {
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1000) return null;
    return payload as T;
  } catch {
    return null;
  }
}
