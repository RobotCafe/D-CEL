"use client";
import type { User } from "firebase/auth";

/** Sends the fresh ID token to the server, which sets the session cookie. */
export async function startServerSession(user: User): Promise<string> {
  const idToken = await user.getIdToken(true);
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  const body = (await res.json().catch(() => ({}))) as { next?: string; error?: string };
  if (!res.ok) throw new Error(body.error ?? "Sign-in did not work. Please try again.");
  return body.next ?? "/dashboard";
}

export const EMAIL_KEY = "dcel.signInEmail";

export function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-email": "That email address does not look right.",
    "auth/invalid-credential": "That email and password do not match. Check them, or reset your password.",
    "auth/wrong-password": "That email and password do not match. Check them, or reset your password.",
    "auth/user-not-found": "That email and password do not match. Check them, or reset your password.",
    "auth/email-already-in-use": "There is already an account for this email. Sign in instead, or reset your password.",
    "auth/weak-password": "Please choose a longer password (at least 8 characters).",
    "auth/popup-closed-by-user": "The Google window was closed before signing in.",
    "auth/invalid-action-code": "This sign-in link has expired or was already used. Ask for a new one.",
    "auth/too-many-requests": "Too many tries. Please wait a few minutes and try again.",
    "auth/operation-not-allowed": "This sign-in method is not switched on yet. Please tell an admin.",
  };
  if (map[code]) return map[code];
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}
