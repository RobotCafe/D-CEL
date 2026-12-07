import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth } from "@/lib/firebase/admin";
import { findMemberByUid, type Member } from "@/lib/members";
import { gateStatus, requiredVersions, type GateStatus } from "@/lib/agreements";
import { getSettings } from "@/lib/settings/store";
import type { Role } from "@/lib/roles";

export const SESSION_COOKIE = "__session";
export const SESSION_DAYS = 14;

export interface SessionUser {
  uid: string;
  email: string;
  member: Member;
}

/** The signed-in member, or null. Verifies the session cookie (and revocation). */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const decoded = await adminAuth().verifySessionCookie(raw, true);
    const member = await findMemberByUid(decoded.uid);
    if (!member || member.deleted) return null;
    return { uid: decoded.uid, email: decoded.email ?? member.email, member };
  } catch {
    return null;
  }
});

/** The member's gate state under the current settings. */
export async function memberGate(m: Member): Promise<GateStatus> {
  const s = await getSettings();
  return gateStatus(m, requiredVersions(s.photoReleaseRequired !== false));
}

export function hasRole(m: Member, ...roles: Role[]): boolean {
  return m.roles.includes("admin") || roles.some((r) => m.roles.includes(r));
}

/** Signed in, agreements not required. Used by the gate itself. */
export async function requireSignedIn(): Promise<SessionUser> {
  const s = await getSession();
  if (!s) redirect("/sign-in");
  return s;
}

/**
 * Signed in and past the agreement gate. Every member page calls this, so the
 * gate cannot be skipped by going straight to a URL.
 */
export async function requireMember(): Promise<SessionUser> {
  const s = await requireSignedIn();
  if ((await memberGate(s.member)).state !== "ok") redirect("/welcome");
  return s;
}

/** Past the gate and holding one of the roles (admins always pass). */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const s = await requireMember();
  if (!hasRole(s.member, ...roles)) redirect("/dashboard?denied=1");
  return s;
}

export class AccessError extends Error {
  constructor(public status: 401 | 403, message: string) {
    super(message);
  }
}

/**
 * For route handlers and server actions: same checks, but throws an
 * AccessError instead of redirecting.
 */
export async function assertMember(...roles: Role[]): Promise<SessionUser> {
  const s = await getSession();
  if (!s) throw new AccessError(401, "Please sign in.");
  if ((await memberGate(s.member)).state !== "ok") throw new AccessError(403, "Please finish the agreements first.");
  if (roles.length && !hasRole(s.member, ...roles)) throw new AccessError(403, "You do not have access to this.");
  return s;
}

export function actorOf(s: SessionUser) {
  return { uid: s.member.id, name: s.member.name ?? s.member.email };
}
