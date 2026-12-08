import "server-only";
import { AccessError, assertMember, actorOf, type SessionUser } from "@/lib/session";
import type { Actor } from "@/lib/settings/store";
import type { Role } from "@/lib/roles";

export interface ActionState {
  ok?: string;
  error?: string;
}

/**
 * Runs an admin-only server action. Every admin mutation goes through here, so
 * the role check happens on the server for each call, not only on page load.
 */
export async function asAdmin(fn: (actor: Actor, s: SessionUser) => Promise<string | void>): Promise<ActionState> {
  try {
    const s = await assertMember("admin");
    const ok = await fn(actorOf(s), s);
    return { ok: ok || "Saved." };
  } catch (err) {
    if (err instanceof AccessError) return { error: err.message };
    if (err instanceof Error && err.message && !("digest" in err)) return { error: err.message };
    throw err;
  }
}

/** Like asAdmin, for staff roles (admins always pass). */
export async function asStaff(
  roles: Role[],
  fn: (actor: Actor, s: SessionUser) => Promise<string | void>,
): Promise<ActionState> {
  try {
    const s = await assertMember(...roles);
    const ok = await fn(actorOf(s), s);
    return { ok: ok || "Saved." };
  } catch (err) {
    if (err instanceof AccessError) return { error: err.message };
    if (err instanceof Error && err.message && !("digest" in err)) return { error: err.message };
    throw err;
  }
}
