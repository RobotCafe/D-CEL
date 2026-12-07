import "server-only";
import { cache } from "react";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { DEFAULT_THEME, sanitizeTheme, type Theme } from "./definitions";
import type { Actor } from "@/lib/settings/store";

const THEME_DOC = "theme/current";

/** The current theme. Falls back to the default if Firebase is not configured yet. */
export const getTheme = cache(async (): Promise<Theme> => {
  try {
    const snap = await db().doc(THEME_DOC).get();
    return snap.exists ? sanitizeTheme(snap.data() ?? {}) : DEFAULT_THEME;
  } catch (err) {
    console.error("Theme could not be loaded; using the default.", err);
    return DEFAULT_THEME;
  }
});

/** Saves the theme and logs each changed field in settingChanges. */
export async function saveTheme(next: Theme, actor: Actor): Promise<number> {
  const ref = db().doc(THEME_DOC);
  return db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const old = snap.exists ? sanitizeTheme(snap.data() ?? {}) : DEFAULT_THEME;
    const changed = (Object.keys(next) as (keyof Theme)[]).filter(
      (k) => k !== "preset" && JSON.stringify(old[k]) !== JSON.stringify(next[k]),
    );
    if (changed.length === 0) return 0;
    tx.set(ref, { ...next, lastChangedBy: actor.uid, lastChangedByName: actor.name, updatedAt: FieldValue.serverTimestamp() });
    for (const k of changed) {
      tx.create(db().collection("settingChanges").doc(), {
        key: `theme.${k}`,
        label: `Design: ${k}`,
        oldValue: old[k],
        newValue: next[k],
        oldDisplay: String(old[k] ?? "blank"),
        newDisplay: String(next[k] ?? "blank"),
        by: actor.uid,
        byName: actor.name,
        at: FieldValue.serverTimestamp(),
      });
    }
    return changed.length;
  });
}
