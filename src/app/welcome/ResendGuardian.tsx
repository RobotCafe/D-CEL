"use client";
import { useActionState } from "react";
import { resendGuardianEmail, type GateFormState } from "./actions";

export function ResendGuardian() {
  const [state, action, pending] = useActionState<GateFormState, FormData>(() => resendGuardianEmail(), {});
  return (
    <form action={action} className="stack">
      <div className="row">
        <button className="btn-outline" disabled={pending}>{pending ? "Sending…" : "Send the email again"}</button>
      </div>
      <div aria-live="polite">
        {state.sent ? <div className="success small">{state.sent}</div> : null}
        {state.error ? <div className="error small">{state.error}</div> : null}
      </div>
    </form>
  );
}
