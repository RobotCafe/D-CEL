"use client";
import { useActionState, useState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import { answerDataRequest } from "./actions";

export function AnswerForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(answerDataRequest.bind(null, id), {});
  const [choice, setChoice] = useState<"delete" | "close">("delete");
  if (state.ok) return <ActionMessage state={state} />;
  return (
    <form action={action} className="stack" style={{ gap: 8 }}>
      <div className="row">
        <label className="check light"><input type="radio" name="choice" value="delete" checked={choice === "delete"} onChange={() => setChoice("delete")} /> Carry out the deletion</label>
        <label className="check light"><input type="radio" name="choice" value="close" checked={choice === "close"} onChange={() => setChoice("close")} /> Close without deleting</label>
      </div>
      <label className="field">
        <span className="hint">{choice === "close" ? "Why (required), e.g. the member withdrew the request" : "Note (optional)"}</span>
        <input type="text" name="note" />
      </label>
      {choice === "delete" ? (
        <label className="check light"><input type="checkbox" name="confirm" /> I understand this removes their sign-in, profile and agreements and cannot be undone.</label>
      ) : null}
      <div className="row"><button className={choice === "delete" ? "btn btn-danger btn-sm" : "btn-outline btn-sm"} disabled={pending}>{choice === "delete" ? "Delete their data" : "Close the request"}</button></div>
      <ActionMessage state={state} />
    </form>
  );
}
