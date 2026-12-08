"use client";
import { useActionState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import type { CollectionSpec, RecordValues } from "@/lib/adminCollections";
import { saveRecord } from "@/app/admin/collectionActions";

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
  return (
    <form action={action} className="stack">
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
