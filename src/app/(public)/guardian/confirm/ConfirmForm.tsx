"use client";
import { useActionState } from "react";
import { confirmAsGuardian, type ConfirmState } from "./actions";

export function ConfirmForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ConfirmState, FormData>(confirmAsGuardian.bind(null, token), {});
  if (state.done) {
    return <div className="success">Thank you. Your confirmation is recorded, and they can now use the site.</div>;
  }
  return (
    <form action={action} className="stack">
      <label className="field" style={{ maxWidth: 420 }}>
        Your name
        <input type="text" name="guardianName" required autoComplete="name" />
      </label>
      <label className="check light">
        <input type="checkbox" required />
        I am their parent or guardian, I have read the agreements above, and I confirm them on their behalf.
      </label>
      <div aria-live="polite">{state.error ? <div className="error small">{state.error}</div> : null}</div>
      <div className="row"><button className="btn" disabled={pending}>{pending ? "Saving…" : "Confirm"}</button></div>
    </form>
  );
}
