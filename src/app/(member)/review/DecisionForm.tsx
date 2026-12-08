"use client";
import { useActionState, useState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";

const KINDS = [
  { key: "approve", label: "Approve", hint: "Optional message to the member." },
  { key: "changes", label: "Ask for changes", hint: "Say what you would like changed. The member can reply or update the file." },
  { key: "decline", label: "Decline with a reason", hint: "Rare, and always explained, with an alternative such as a repair route or a better design. The member sees this." },
] as const;

export function DecisionForm({ action, repair = false }: { action: (s: ActionState, f: FormData) => Promise<ActionState>; repair?: boolean }) {
  const [state, run, pending] = useActionState(action, {});
  const [kind, setKind] = useState<(typeof KINDS)[number]["key"]>("approve");
  const current = KINDS.find((k) => k.key === kind)!;
  return (
    <form action={run} className="stack">
      <fieldset className="row" style={{ border: 0, padding: 0, margin: 0, gap: 16 }}>
        <legend className="sr-only">Decision</legend>
        {KINDS.map((k) => (
          <label key={k.key} className="check light">
            <input type="radio" name="kind" value={k.key} checked={kind === k.key} onChange={() => setKind(k.key)} /> {k.label}
          </label>
        ))}
      </fieldset>
      <label className="field">
        Message to the member
        <textarea name="message" maxLength={2000} required={kind !== "approve"} />
        <span className="hint">{current.hint}</span>
      </label>
      {repair && kind === "approve" ? (
        <label className="check light">
          <input type="checkbox" name="repairConfirmed" /> This is a real repair: I have seen what it fixes (counted on the impact page)
        </label>
      ) : null}
      <div className="row">
        <button className={kind === "decline" ? "btn-outline ink" : "btn"} disabled={pending}>
          {pending ? "Saving…" : current.label}
        </button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}
