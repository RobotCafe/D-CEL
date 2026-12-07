import { NextResponse, type NextRequest } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";
import { ensureMember } from "@/lib/members";
import { SESSION_COOKIE, SESSION_DAYS, memberGate } from "@/lib/session";
import { sameOrigin } from "@/lib/http";

/**
 * Exchanges a fresh Firebase ID token for an httpOnly session cookie and makes
 * sure the member record exists. Only verified email addresses get a session,
 * because the member record (and any invited roles) is matched by email.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const { idToken } = (await req.json().catch(() => ({}))) as { idToken?: string };
  if (!idToken) return NextResponse.json({ error: "Missing sign-in token." }, { status: 400 });

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(idToken, true);
  } catch {
    return NextResponse.json({ error: "Your sign-in could not be checked. Please try again." }, { status: 401 });
  }
  if (!decoded.email) return NextResponse.json({ error: "Your account has no email address." }, { status: 400 });
  if (!decoded.email_verified) {
    return NextResponse.json(
      { error: "Please confirm your email address first: open the link we sent you, then sign in again.", code: "unverified" },
      { status: 403 },
    );
  }
  if (Date.now() / 1000 - decoded.auth_time > 5 * 60) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const member = await ensureMember(decoded.uid, decoded.email, (decoded.name as string | undefined) ?? null);
  if (member.deleted) return NextResponse.json({ error: "This account was deleted at the member's request." }, { status: 403 });

  const expiresIn = SESSION_DAYS * 24 * 60 * 60 * 1000;
  const cookie = await adminAuth().createSessionCookie(idToken, { expiresIn });
  const next = (await memberGate(member)).state === "ok" ? "/dashboard" : "/welcome";
  const res = NextResponse.json({ next });
  res.cookies.set(SESSION_COOKIE, cookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: expiresIn / 1000,
  });
  return res;
}

/** Signs out: clears the cookie and revokes the sign-in everywhere for this account. */
export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const raw = req.cookies.get(SESSION_COOKIE)?.value;
  if (raw) {
    try {
      const decoded = await adminAuth().verifySessionCookie(raw);
      await adminAuth().revokeRefreshTokens(decoded.sub);
    } catch {
      // Already invalid: nothing to revoke.
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
