import "server-only";
import { cache } from "react";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import {
  SETTINGS_BY_KEY,
  defaultSettings,
  formatSettingValue,
  type SettingValue,
  type Settings,
} from "./definitions";

const SETTINGS_DOC = "settings/current";

/** All settings, stored values over defaults. Cached for one request. */
export const getSettings = cache(async (): Promise<Settings> => {
  const snap = await db().doc(SETTINGS_DOC).get();
  const stored = (snap.data()?.values ?? {}) as Settings;
  const out = defaultSettings();
  for (const key of Object.keys(out)) {
    if (key in stored) out[key] = stored[key];
  }
  return out;
});

export interface Actor {
  uid: string;
  name: string;
}

/**
 * Writes one setting and its change-log entry in the same transaction.
 * Returns false when the value did not change (nothing is logged).
 */
export async function updateSetting(key: string, value: SettingValue, actor: Actor): Promise<boolean> {
  const def = SETTINGS_BY_KEY[key];
  if (!def) throw new Error(`Unknown setting ${key}`);
  const ref = db().doc(SETTINGS_DOC);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const values = (snap.data()?.values ?? {}) as Settings;
    const old = key in values ? values[key] : def.default;
    if (JSON.stringify(old) === JSON.stringify(value)) return false;
    tx.set(ref, { values: { [key]: value }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.create(db().collection("settingChanges").doc(), {
      key,
      label: def.label,
      oldValue: old,
      newValue: value,
      oldDisplay: formatSettingValue(def, old),
      newDisplay: formatSettingValue(def, value),
      by: actor.uid,
      byName: actor.name,
      at: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

/** Text for a setting that may be blank, with the placeholder the brief asks for. */
export function orPlaceholder(v: SettingValue, placeholder: string, unit = ""): string {
  if (v === null || v === undefined || v === "") return `[${placeholder}]`;
  return unit ? `${v} ${unit}` : String(v);
}
