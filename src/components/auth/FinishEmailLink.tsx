"use client";
import { useEffect, useRef, useState } from "react";
import { isSignInWithEmailLink, signInWithEmailLink } from "firebase/auth";
import { clientAuth } from "@/lib/firebase/client";
import { EMAIL_KEY, friendlyAuthError, startServerSession } from "./sessionClient";

export function FinishEmailLink() {
  const [needEmail, setNeedEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  async function finish(address: string) {
    setBusy(true);
    setError(null);
    try {
      const cred = await signInWithEmailLink(clientAuth(), address, window.location.href);
      window.localStorage.removeItem(EMAIL_KEY);
      window.location.href = await startServerSession(cred.user);
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!isSignInWithEmailLink(clientAuth(), window.location.href)) {
      // Reads the browser-only URL once on mount; there is no server value to start from.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("This is not a valid sign-in link. Ask for a new one from the sign-in page.");
      return;
    }
    const saved = window.localStorage.getItem(EMAIL_KEY);
    if (saved) void finish(saved);
    else setNeedEmail(true);
  }, []);

  return (
    <div className="stack">
      {needEmail ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void finish(email.trim());
          }}
        >
          <p style={{ margin: 0 }}>You opened the link on a different device or browser. Please confirm your email address.</p>
          <label className="field">
            Email
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn" disabled={busy}>Continue</button>
        </form>
      ) : !error ? (
        <p className="muted" style={{ margin: 0 }}>Signing you in…</p>
      ) : null}
      {error ? (
        <div className="error small">
          {error} <a href="/sign-in">Back to sign in</a>
        </div>
      ) : null}
    </div>
  );
}
