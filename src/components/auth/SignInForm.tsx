"use client";
import { useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { clientAuth } from "@/lib/firebase/client";
import { EMAIL_KEY, friendlyAuthError, startServerSession } from "./sessionClient";

type Method = "emailLink" | "password";

export function SignInForm({ method, initialEmail }: { method: Method; initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  const google = () =>
    run(async () => {
      const cred = await signInWithPopup(clientAuth(), new GoogleAuthProvider());
      window.location.href = await startServerSession(cred.user);
    });

  const emailLink = () =>
    run(async () => {
      await sendSignInLinkToEmail(clientAuth(), email.trim(), {
        url: `${window.location.origin}/auth/finish`,
        handleCodeInApp: true,
      });
      window.localStorage.setItem(EMAIL_KEY, email.trim());
      setInfo(`We sent a sign-in link to ${email.trim()}. Open it on this device to continue. It may take a minute, and can land in spam.`);
    });

  const passwordSubmit = () =>
    run(async () => {
      const auth = clientAuth();
      if (creating) {
        if (password.length < 8) throw new Error("Please choose a password of at least 8 characters.");
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(cred.user, { url: `${window.location.origin}/sign-in` });
        await signOut(auth);
        setCreating(false);
        setInfo(`Account created. We sent a link to ${email.trim()} to confirm your address. Open it, then sign in here.`);
        return;
      }
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!cred.user.emailVerified) {
        await sendEmailVerification(cred.user, { url: `${window.location.origin}/sign-in` });
        await signOut(auth);
        throw new Error(`Please confirm your email address first. We sent a new link to ${email.trim()}.`);
      }
      window.location.href = await startServerSession(cred.user);
    });

  const reset = () =>
    run(async () => {
      if (!email.trim()) throw new Error("Enter your email address first.");
      await sendPasswordResetEmail(clientAuth(), email.trim());
      setInfo(`If there is an account for ${email.trim()}, we sent a link to choose a new password.`);
    });

  return (
    <div className="stack" style={{ gap: 14 }}>
      <button type="button" className="btn-outline ink" onClick={google} disabled={busy}>
        Continue with Google
      </button>
      <div className="small muted" style={{ textAlign: "center" }}>or</div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (method === "emailLink") emailLink();
          else passwordSubmit();
        }}
      >
        <label className="field">
          Email
          <input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {method === "password" ? (
          <label className="field">
            Password
            <input
              type="password"
              required
              minLength={creating ? 8 : undefined}
              autoComplete={creating ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        ) : null}
        <button type="submit" className="btn" disabled={busy}>
          {method === "emailLink" ? "Email me a sign-in link" : creating ? "Create my account" : "Sign in"}
        </button>
        {method === "password" ? (
          <div className="row small">
            <button type="button" className="btn-quiet" onClick={() => setCreating(!creating)}>
              {creating ? "I already have an account" : "New here? Create an account"}
            </button>
            {!creating ? (
              <button type="button" className="btn-quiet" onClick={reset}>
                Forgot your password?
              </button>
            ) : null}
          </div>
        ) : null}
      </form>
      <div aria-live="polite">
        {error ? <div className="error small">{error}</div> : null}
        {info ? <div className="success small">{info}</div> : null}
      </div>
    </div>
  );
}
