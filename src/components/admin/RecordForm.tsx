"use client";
import { useActionState, useRef, useState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import type { CollectionSpec, FieldSpec, RecordValues } from "@/lib/adminCollections";
import { saveRecord } from "@/app/admin/collectionActions";

const NEW = "__new__";

/**
 * A dropdown of common choices with "Add new…" at the top. Picking "Add new"
 * shows a text box; the value sent is whatever is picked or typed.
 */
function ComboField({ f, value, choices, onPick }: { f: FieldSpec; value: string; choices: string[]; onPick: (v: string) => void }) {
  const [pick, setPick] = useState(value === "" ? "" : choices.includes(value) ? value : NEW);
  const [typed, setTyped] = useState(choices.includes(value) ? "" : value);
  const current = pick === NEW ? typed : pick;
  return (
    <label className="field">
      {f.label}
      <select
        value={pick}
        required={f.required}
        onChange={(e) => {
          setPick(e.target.value);
          if (e.target.value !== NEW) onPick(e.target.value);
        }}
      >
        <option value="" disabled>Choose…</option>
        <option value={NEW}>+ Add new…</option>
        {choices.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      {pick === NEW ? (
        <input type="text" value={typed} required={f.required} maxLength={120} placeholder={`New ${f.label.toLowerCase()}`} onChange={(e) => setTyped(e.target.value)} autoFocus />
      ) : null}
      <input type="hidden" name={f.key} value={current} />
    </label>
  );
}

export function RecordForm({
  spec,
  id,
  values,
  options,
}: {
  spec: CollectionSpec;
  id: string | null;
  values: RecordValues;
  options: Record<string, { value: string; label: string }[]>;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveRecord.bind(null, spec.name, id), {});
  const form = useRef<HTMLFormElement>(null);

  // Choosing a known value fills the fields it implies (only ones still empty when editing).
  function fill(f: FieldSpec, v: string) {
    const target = f.fills?.[v];
    if (!target || !form.current) return;
    for (const [key, val] of Object.entries(target)) {
      const el = form.current.elements.namedItem(key);
      if (el instanceof HTMLInputElement && (!id || el.value === "")) el.value = String(val);
    }
  }

  return (
    <form ref={form} action={action} className="stack">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12, alignItems: "end" }}>
        {spec.fields.map((f) => {
          const v = values[f.key];
          if (f.type === "boolean") {
            return (
              <label key={f.key} className="check light">
                <input type="checkbox" name={f.key} defaultChecked={id ? !!v : true} /> {f.label}
              </label>
            );
          }
          if (f.type === "combo") {
            const choices = (options[`combo:${f.key}`] ?? []).map((o) => o.value);
            return <ComboField key={f.key} f={f} value={v === null || v === undefined ? "" : String(v)} choices={choices} onPick={(x) => fill(f, x)} />;
          }
          if (f.type === "select") {
            const opts = Array.isArray(f.options) ? f.options.map((o) => ({ value: o, label: o })) : options[f.options ?? ""] ?? [];
            return (
              <label key={f.key} className="field">
                {f.label}
                <select name={f.key} defaultValue={v === null || v === undefined ? "" : String(v)}>
                  <option value="">None</option>
                  {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </label>
            );
          }
          return (
            <label key={f.key} className="field">
              {f.label}
              <input
                type={f.type === "number" ? "number" : f.type === "email" ? "email" : "text"}
                name={f.key}
                required={f.required}
                min={f.type === "number" ? 0 : undefined}
                step={f.type === "number" ? "any" : undefined}
                defaultValue={v === null || v === undefined ? "" : String(v)}
                placeholder={f.hint}
              />
            </label>
          );
        })}
      </div>
      <div className="row"><button className={id ? "btn-outline btn-sm" : "btn"} disabled={pending}>{id ? "Save" : `Add ${spec.singular}`}</button></div>
      <ActionMessage state={state} />
    </form>
  );
}
