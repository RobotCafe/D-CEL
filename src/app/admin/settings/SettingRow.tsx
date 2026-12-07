"use client";
import { useActionState } from "react";
import type { ActionState } from "@/lib/adminActions";
import type { SettingDefinition, SettingValue } from "@/lib/settings/definitions";
import { saveSetting } from "./actions";

function Input({ def, value }: { def: SettingDefinition; value: SettingValue }) {
  const id = `s-${def.key}`;
  switch (def.type) {
    case "boolean":
      return (
        <select id={id} name="value" defaultValue={value ? "true" : "false"} aria-label={def.label}>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      );
    case "select":
      return (
        <select id={id} name="value" defaultValue={String(value ?? "")} aria-label={def.label}>
          {def.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case "list":
      return (
        <textarea id={id} name="value" aria-label={def.label} defaultValue={Array.isArray(value) ? value.join("\n") : ""} placeholder="One per line" />
      );
    case "flags": {
      const v = (value ?? {}) as Record<string, boolean>;
      return (
        <div className="row" style={{ gap: "6px 14px" }}>
          {def.flags?.map((f) => (
            <label key={f.key} className="check light"><input type="checkbox" name="value" value={f.key} defaultChecked={!!v[f.key]} /> {f.label}</label>
          ))}
        </div>
      );
    }
    case "number":
    case "money":
      return (
        <input
          id={id}
          type="number"
          name="value"
          step="any"
          min={def.min ?? 0}
          aria-label={def.label}
          defaultValue={value === null ? "" : String(value)}
          placeholder="Blank until set"
        />
      );
    default:
      return (
        <input id={id} type={def.type === "url" ? "url" : "text"} name="value" aria-label={def.label} defaultValue={value === null ? "" : String(value)} placeholder="Blank until set" />
      );
  }
}

export function SettingRow({ def, value, display }: { def: SettingDefinition; value: SettingValue; display: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveSetting.bind(null, def.key), {});
  return (
    <form action={action} className="row" style={{ alignItems: "flex-start", padding: "14px 0", borderTop: "1px solid var(--line)" }}>
      <div style={{ flex: "2 1 260px" }}>
        <label htmlFor={`s-${def.key}`} style={{ fontWeight: 600, fontSize: 15 }}>{def.label}</label>
        {def.note ? <div className="tiny muted">{def.note}</div> : null}
        <div className="tiny muted">Now: {display}</div>
      </div>
      <div style={{ flex: "2 1 240px" }} className="stack">
        <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}><Input def={def} value={value} /></div>
          {def.unit && (def.type === "number" || def.type === "money") ? <span className="small muted" style={{ paddingTop: 10 }}>{def.unit}</span> : null}
        </div>
        <ActionMessage state={state} />
      </div>
      <button className="btn-outline btn-sm" disabled={pending} style={{ marginTop: 4 }}>Save</button>
    </form>
  );
}

function ActionMessage({ state }: { state: ActionState }) {
  if (!state.ok && !state.error) return null;
  return <div aria-live="polite" className={state.error ? "error tiny" : "success tiny"}>{state.error ?? state.ok}</div>;
}
