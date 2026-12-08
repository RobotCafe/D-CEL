"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asStaff, type ActionState } from "@/lib/adminActions";
import { adminEmails } from "@/lib/members";
import { sendMail, siteUrl } from "@/lib/email";

const text = (form: FormData, key: string, max = 2000) => String(form.get(key) ?? "").trim().slice(0, max);

/**
 * Logs a safety incident in the Montreal database and emails the admins (with a
 * link, not the details). Only admins can read the log; it is never public.
 */
export async function logIncident(_: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const when = text(form, "when", 40);
    const what = text(form, "what");
    if (!when || !what) throw new Error("Give the date and time, and what happened.");
    const who = ["member", "volunteer", "visitor"].includes(String(form.get("who"))) ? String(form.get("who")) : "other";
    const ref = await db().collection("incidents").add({
      when,
      who,
      involved: text(form, "involved", 300),
      what,
      injury: form.get("injury") === "on",
      firstAid: form.get("firstAid") === "on",
      followUp: text(form, "followUp"),
      changes: text(form, "changes"),
      status: "open",
      loggedBy: actor.uid,
      loggedByName: actor.name,
      at: FieldValue.serverTimestamp(),
    });
    try {
      const to = await adminEmails();
      if (to.length) {
        await sendMail({
          to,
          subject: `Incident logged${form.get("injury") === "on" ? " (someone was hurt)" : ""}`,
          paragraphs: [`${actor.name} logged a safety incident (${when}). Details are in the admin incident log.`, `${siteUrl()}/admin/incidents#${ref.id}`],
        });
      }
    } catch (err) {
      console.error("Incident email failed", err);
    }
    revalidatePath("/admin/incidents");
    return "Saved, and the admins have been emailed.";
  });
}

export async function closeIncident(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["admin"], async (actor) => {
    await db().collection("incidents").doc(id).update({
      status: form.get("closed") === "on" ? "closed" : "open",
      followUp: text(form, "followUp"),
      changes: text(form, "changes"),
      updatedBy: actor.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    revalidatePath("/admin/incidents");
    return "Saved.";
  });
}
