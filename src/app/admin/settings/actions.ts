"use server";
import { revalidatePath } from "next/cache";
import { asAdmin, type ActionState } from "@/lib/adminActions";
import { SETTINGS_BY_KEY, parseSettingInput } from "@/lib/settings/definitions";
import { updateSetting } from "@/lib/settings/store";

export async function saveSetting(key: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const def = SETTINGS_BY_KEY[key];
    if (!def) throw new Error("Unknown setting.");
    const raw = def.type === "flags" ? form.getAll("value") : form.get("value");
    const value = parseSettingInput(def, raw);
    const changed = await updateSetting(key, value, actor);
    revalidatePath("/", "layout");
    return changed ? "Saved and logged." : "No change.";
  });
}
