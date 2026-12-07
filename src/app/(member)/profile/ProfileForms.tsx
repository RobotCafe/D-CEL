"use client";
import { useActionState } from "react";
import { requestDeletion, setPhotoOptOut, type ProfileState } from "./actions";

function Message({ state }: { state: ProfileState }) {
  return (
    <div aria-live="polite">
      {state.ok ? <div className="success small">{state.ok}</div> : null}
      {state.error ? <div className="error small">{state.error}</div> : null}
    </div>
  );
}

export function PhotoOptOutForm({ optOut }: { optOut: boolean }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(setPhotoOptOut, {});
  return (
    <form action={action} className="stack">
      <label className="check light">
        <input type="checkbox" name="photoOptOut" defaultChecked={optOut} />
        Please do not photograph me. Objects are still photographed.
      </label>
      <div className="row"><button className="btn-outline btn-sm" disabled={pending}>Save</button></div>
      <Message state={state} />
    </form>
  );
}

export function DeletionForm({ pending: alreadyOpen, isMinor }: { pending: boolean; isMinor: boolean }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(requestDeletion, {});
  if (alreadyOpen && !state.ok) return <div className="notice small">Your request to delete your account is with us.</div>;
  if (isMinor) return <p className="small muted" style={{ margin: 0 }}>You are under 18, so a parent or guardian makes this request.</p>;
  return (
    <form action={action} className="stack">
      <label className="check light">
        <input type="checkbox" name="confirm" />
        I want my account deleted. I understand that payment records are kept, without my name, for the bookkeeping period.
      </label>
      <div className="row"><button className="btn-outline btn-sm" disabled={pending}>Ask to delete my account</button></div>
      <Message state={state} />
    </form>
  );
}
