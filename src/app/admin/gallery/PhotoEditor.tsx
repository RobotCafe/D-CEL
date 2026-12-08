"use client";
import { useActionState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";

export function PhotoEditor({
  action,
  title,
  caption,
  visible,
  featured,
}: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  title: string;
  caption: string;
  visible: boolean;
  featured: boolean;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className="stack" style={{ gap: 8 }}>
      <label className="field">Title<input type="text" name="title" defaultValue={title} maxLength={120} /></label>
      <label className="field">Caption<input type="text" name="caption" defaultValue={caption} maxLength={300} /></label>
      <div className="row">
        <label className="check light"><input type="checkbox" name="visible" defaultChecked={visible} /> Visible</label>
        <label className="check light"><input type="checkbox" name="featured" defaultChecked={featured} /> Featured</label>
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn btn-sm" name="op" value="save" disabled={pending}>Save</button>
        <button className="btn-outline btn-sm" name="op" value="up" disabled={pending} aria-label="Move up">↑</button>
        <button className="btn-outline btn-sm" name="op" value="down" disabled={pending} aria-label="Move down">↓</button>
        <button
          className="btn-quiet btn-sm"
          name="op"
          value="delete"
          disabled={pending}
          onClick={(e) => { if (!window.confirm("Delete this photo for good? Hiding keeps it in the record.")) e.preventDefault(); }}
        >
          Delete
        </button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}
