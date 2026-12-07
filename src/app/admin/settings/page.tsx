import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { SETTINGS, SETTING_GROUPS, formatSettingValue } from "@/lib/settings/definitions";
import { SettingRow } from "./SettingRow";

export const metadata = { title: "Settings" };

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });

export default async function SettingsPage() {
  const [values, log] = await Promise.all([
    getSettings(),
    db().collection("settingChanges").orderBy("at", "desc").limit(60).get(),
  ]);
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Settings</h1>
        <p className="lead">
          Every rule, number and threshold lives here and can be edited without a code change. Each edit is logged with
          who, the old value, the new value and the time. Texts that quote a setting read from it. Blank means not set yet:
          the site shows a placeholder.
        </p>
      </div>
      <div className="grid">
        <div className="main stack" style={{ gap: 24 }}>
          {SETTING_GROUPS.map((g) => (
            <section key={g} className="card" style={{ gap: 0 }}>
              <div className="eyebrow" style={{ paddingBottom: 6 }}>{g}</div>
              {SETTINGS.filter((s) => s.group === g).map((def) => (
                <SettingRow key={def.key} def={def} value={values[def.key]} display={formatSettingValue(def, values[def.key])} />
              ))}
            </section>
          ))}
          <p className="small muted">
            Density and filament diameter are set per material in the stock section (Phase 3). The K2 build volume is set
            with the request form (Phase 2), once confirmed on the real printers.
          </p>
        </div>
        <aside className="card side">
          <h2>Change log</h2>
          <ul className="list small">
            {log.docs.map((d) => {
              const c = d.data();
              return (
                <li key={d.id}>
                  <strong>{c.byName}</strong> changed {c.label}
                  <div>{c.oldDisplay} → {c.newDisplay}</div>
                  <div className="tiny muted">{c.at ? fmt.format(c.at.toDate()) : ""}</div>
                </li>
              );
            })}
            {log.empty ? <li className="muted">No changes yet. Defaults are in use.</li> : null}
          </ul>
        </aside>
      </div>
    </div>
  );
}
