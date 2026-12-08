"use client";
import { useActionState, useEffect, useRef } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";

/** A reply box for the conversation about a request. */
export function MessageForm({
  action,
  label,
  placeholder,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  label: string;
  placeholder?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={run} className="stack" style={{ gap: 8 }}>
      <label className="field">
        {label}
        <textarea name="message" required maxLength={2000} placeholder={placeholder} />
      </label>
      <div className="row">
        <button className="btn-outline btn-sm" disabled={pending}>{pending ? "Sending…" : "Send"}</button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

/** One button that runs a bound action after a confirmation. */
export function ConfirmButton({
  action,
  label,
  confirm,
  className = "btn-outline btn-sm ink",
}: {
  action: (state: ActionState) => Promise<ActionState>;
  label: string;
  confirm: string;
  className?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form
      action={run}
      onSubmit={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
      className="stack"
      style={{ gap: 8 }}
    >
      <div><button className={className} disabled={pending}>{label}</button></div>
      <ActionMessage state={state} />
    </form>
  );
}
