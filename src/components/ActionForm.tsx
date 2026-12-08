"use client";
import { useActionState, type ReactNode } from "react";
import { ActionMessage } from "./ActionMessage";
import type { ActionState } from "@/lib/adminActions";

/**
 * A small form around a bound server action: the fields come as children
 * (rendered on the server), the result shows underneath.
 */
export function ActionForm({
  action,
  submit,
  children,
  confirm,
  button = "btn btn-sm",
  inline = false,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submit: string;
  children?: ReactNode;
  confirm?: string;
  button?: string;
  inline?: boolean;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form
      action={run}
      onSubmit={confirm ? (e) => { if (!window.confirm(confirm)) e.preventDefault(); } : undefined}
      className={inline ? "row" : "stack"}
      style={{ gap: inline ? 8 : 10, alignItems: inline ? "end" : undefined }}
    >
      {children}
      <div><button className={button} disabled={pending}>{pending ? "Saving…" : submit}</button></div>
      <ActionMessage state={state} />
    </form>
  );
}
