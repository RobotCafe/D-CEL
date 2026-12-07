"use client";
import { useActionState, useState } from "react";
import { acceptAgreements, type GateFormState } from "./actions";

interface Doc {
  id: string;
  title: string;
  summary: string;
  version: number;
  required: boolean;
  previouslyAccepted: number | null;
}

export function GateForm(props: {
  docs: Doc[];
  name: string;
  isMinor: boolean | null;
  guardianEmail: string;
  photoOptOut: boolean;
  ageGroups: string[];
  ageGroup: string;
  retentionNote: string;
}) {
  const [state, action, pending] = useActionState<GateFormState, FormData>(acceptAgreements, {});
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [minor, setMinor] = useState<"yes" | "no" | "">(props.isMinor === null ? "" : props.isMinor ? "yes" : "no");
  const ready = props.docs.every((d) => !d.required || ticked[d.id]) && minor !== "";

  return (
    <form action={action} className="stack" style={{ gap: 16 }}>
      <label className="field" style={{ maxWidth: 420 }}>
        Your name
        <input type="text" name="name" required defaultValue={props.name} autoComplete="name" />
        <span className="hint">Shown to staff only, never on public pages.</span>
      </label>

      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Are you under 18?</legend>
        <div className="row">
          <label className="check light"><input type="radio" name="isMinor" value="no" checked={minor === "no"} onChange={() => setMinor("no")} /> No</label>
          <label className="check light"><input type="radio" name="isMinor" value="yes" checked={minor === "yes"} onChange={() => setMinor("yes")} /> Yes</label>
        </div>
      </fieldset>

      {props.ageGroups.length ? (
        <label className="field" style={{ maxWidth: 420 }}>
          Age group
          <select name="ageGroup" required defaultValue={props.ageGroup}>
            <option value="" disabled>Choose one</option>
            {props.ageGroups.map((g) => <option key={g}>{g}</option>)}
          </select>
          <span className="hint">Funder reports count members by age group. They never include names.</span>
        </label>
      ) : null}

      <div className="stack">
        {props.docs.map((d) => (
          <div key={d.id} style={{ border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: "14px 16px" }} className="stack">
            <label className="check" style={{ fontSize: 16 }}>
              <input
                type="checkbox"
                name={`agree_${d.id}`}
                checked={!!ticked[d.id]}
                onChange={(e) => setTicked({ ...ticked, [d.id]: e.target.checked })}
              />
              {d.title}
              {!d.required ? <span className="pill grey">optional</span> : null}
            </label>
            <div className="small muted" style={{ marginLeft: 28 }}>
              {d.id === "privacy" ? `What we keep, why, and for how long${props.retentionNote}. ` : `${d.summary} `}
              <a href={`/terms/${d.id}`} target="_blank" rel="noreferrer">Read the full text</a> · version {d.version}
              {d.previouslyAccepted && d.previouslyAccepted !== d.version ? (
                <> · <strong>changed since you agreed to version {d.previouslyAccepted}</strong></>
              ) : null}
            </div>
            {d.id === "photo" ? (
              <label className="check light" style={{ marginLeft: 28 }}>
                <input type="checkbox" name="photoOptOut" defaultChecked={props.photoOptOut} />
                Please do not photograph me. If you tick this, we will not photograph you. Objects are still photographed.
              </label>
            ) : null}
          </div>
        ))}
      </div>

      {minor === "yes" ? (
        <div className="notice stack" style={{ gap: 8 }}>
          <div style={{ fontWeight: 600 }}>You are under 18</div>
          <p className="small" style={{ margin: 0 }}>
            A parent or guardian confirms these agreements for you. We will email them a link. You can use the site once they confirm.
          </p>
          <label className="field" style={{ maxWidth: 420 }}>
            Parent or guardian&apos;s email
            <input type="email" name="guardianEmail" required defaultValue={props.guardianEmail} placeholder="guardian@example.com" />
          </label>
        </div>
      ) : null}

      <div aria-live="polite">{state.error ? <div className="error small">{state.error}</div> : null}</div>
      <div className="row">
        <button className="btn" disabled={!ready || pending}>{pending ? "Saving…" : "Agree and continue"}</button>
        {!ready ? <span className="small muted">Becomes active when every agreement is ticked and you have answered the age question.</span> : null}
      </div>
    </form>
  );
}
