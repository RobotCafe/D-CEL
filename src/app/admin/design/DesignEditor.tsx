"use client";
import { useActionState, useState, type CSSProperties } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import {
  BODY_FONTS,
  COLOUR_FIELDS,
  DEFAULT_THEME,
  HEADING_FONTS,
  PRESETS,
  contrastChecks,
  themeCssVars,
  type Theme,
} from "@/lib/theme/definitions";
import { saveThemeAction } from "./actions";

export function DesignEditor({ initial }: { initial: Theme }) {
  const [t, setT] = useState<Theme>(initial);
  const [state, action, pending] = useActionState<ActionState, FormData>(saveThemeAction, {});
  const checks = contrastChecks(t);
  const failing = checks.filter((c) => !c.passes);
  const set = <K extends keyof Theme>(k: K, v: Theme[K]) => setT({ ...t, [k]: v, preset: null });

  return (
    <div className="grid">
      <form action={action} className="card main">
        <input type="hidden" name="theme" value={JSON.stringify(t)} />
        <h2>Colours</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
          {COLOUR_FIELDS.map((f) => (
            <label key={f.key} className="row" style={{ flexWrap: "nowrap", gap: 10 }}>
              <input type="color" value={t[f.key] as string} onChange={(e) => set(f.key, e.target.value.toUpperCase() as never)} aria-label={f.label} />
              <span className="stack" style={{ gap: 0 }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{f.label}</span>
                <span className="tiny muted">{f.hint} · {t[f.key] as string}</span>
              </span>
            </label>
          ))}
        </div>

        <h2>Fonts and shape</h2>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <label className="field" style={{ width: 220 }}>
            Headings
            <select value={t.headingFont} onChange={(e) => set("headingFont", e.target.value)}>
              {HEADING_FONTS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label className="field" style={{ width: 220 }}>
            Body
            <select value={t.bodyFont} onChange={(e) => set("bodyFont", e.target.value)}>
              {BODY_FONTS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
          <label className="field" style={{ width: 160 }}>
            Corner radius (px)
            <input type="number" min={0} max={32} value={t.radius} onChange={(e) => set("radius", Number(e.target.value))} />
          </label>
        </div>
        <label className="field">
          Logo address <span className="hint">optional; an https:// link to an image</span>
          <input type="url" value={t.logoUrl ?? ""} onChange={(e) => set("logoUrl", e.target.value || null)} placeholder="https://" />
        </label>

        <div className="stack" style={{ gap: 6 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>Presets</div>
          <div className="row">
            {Object.keys(PRESETS).map((name) => (
              <button
                type="button"
                key={name}
                className={t.preset === name ? "btn btn-sm" : "btn-outline btn-sm"}
                onClick={() => setT({ ...t, ...PRESETS[name], logoUrl: t.logoUrl, preset: name })}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className={failing.length ? "error small" : "success small"}>
          <strong>Contrast check.</strong>{" "}
          {checks.map((c) => `${c.label}: ${c.ratio.toFixed(1)} to 1${c.passes ? "" : " (below 4.5)"}`).join(" · ")}
          {failing.length ? ". Text below 4.5 to 1 is hard for many people to read. You can still save." : ". All pass."}
        </div>

        <div className="row">
          <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save theme"}</button>
          <button type="button" className="btn-outline" onClick={() => setT({ ...DEFAULT_THEME })}>Reset to default</button>
          <button type="button" className="btn-quiet" onClick={() => setT(initial)}>Undo unsaved changes</button>
        </div>
        <ActionMessage state={state} />
      </form>

      <div className="side stack">
        <div className="eyebrow">Live preview</div>
        <Preview t={t} />
      </div>
    </div>
  );
}

function Preview({ t }: { t: Theme }) {
  const vars = themeCssVars(t) as CSSProperties;
  return (
    <div style={{ ...vars, background: "var(--bg)", color: "var(--ink)", fontFamily: "var(--font-body)", border: "1px solid var(--line)", borderRadius: "var(--radius)", overflow: "hidden" }}>
      <div style={{ background: "var(--band)", color: "var(--bg)", padding: "12px 16px", fontFamily: "var(--font-heading)", fontWeight: 700, display: "flex", justifyContent: "space-between" }}>
        <span>Admin</span><span style={{ color: "var(--highlight)", fontFamily: "var(--font-body)", fontWeight: 500, fontSize: 14 }}>Settings</span>
      </div>
      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ fontFamily: "var(--font-heading)", fontWeight: 700, fontSize: 26, lineHeight: 1.15 }}>Make, repair and learn together.</div>
        <div style={{ fontSize: 15 }}>A place on Denman to make, repair and learn together. No experts, no judgment.</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ background: "var(--accent)", color: "#fff", padding: "9px 14px", borderRadius: "calc(var(--radius) - 4px)", fontWeight: 600, fontSize: 14 }}>Become a member</span>
          <a style={{ color: "var(--accent)", fontSize: 14 }}>Bursaries are available. Contact DICES.</a>
        </div>
        <div style={{ border: "1px dashed var(--secondary)", borderRadius: "var(--radius)", padding: 10, fontSize: 13 }}>If you are under 18, a guardian confirms for you.</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 12, fontWeight: 600 }}>
          <span style={{ color: "var(--ok)" }}>● Available</span>
          <span style={{ color: "var(--warn)" }}>● Running low</span>
          <span style={{ color: "var(--danger)" }}>● Out of stock</span>
        </div>
      </div>
    </div>
  );
}
