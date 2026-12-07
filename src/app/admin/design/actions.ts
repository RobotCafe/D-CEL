"use server";
import { revalidatePath } from "next/cache";
import { asAdmin, type ActionState } from "@/lib/adminActions";
import { sanitizeTheme } from "@/lib/theme/definitions";
import { saveTheme } from "@/lib/theme/store";

export async function saveThemeAction(_: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    let input: Record<string, unknown>;
    try {
      input = JSON.parse(String(form.get("theme") ?? "{}"));
    } catch {
      throw new Error("The theme could not be read. Reload and try again.");
    }
    const n = await saveTheme(sanitizeTheme(input), actor);
    revalidatePath("/", "layout");
    return n ? `Saved ${n} change${n === 1 ? "" : "s"}. The whole site now uses this look.` : "No change.";
  });
}
