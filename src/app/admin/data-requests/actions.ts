"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asAdmin, type ActionState } from "@/lib/adminActions";
import { deleteMemberData } from "@/lib/dataRequests";

/** Carries out a deletion request, or closes it with a reason. Both are logged on the request. */
export async function answerDataRequest(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const choice = form.get("choice");
    const note = String(form.get("note") ?? "").trim();
    if (choice === "delete") {
      if (form.get("confirm") !== "on") throw new Error("Tick the box to confirm the deletion.");
      await deleteMemberData(id, actor, note);
      revalidatePath("/admin/data-requests");
      return "Deleted. The member's personal information is gone; nameless records remain for accounting and reports.";
    }
    if (choice === "close") {
      if (!note) throw new Error("Write what happened, for the log.");
      const ref = db().collection("dataRequests").doc(id);
      const snap = await ref.get();
      if (snap.data()?.status !== "open") throw new Error("This request was already answered.");
      await ref.update({ status: "closed", outcome: note, answeredBy: actor.uid, answeredByName: actor.name, answeredAt: FieldValue.serverTimestamp() });
      revalidatePath("/admin/data-requests");
      return "Closed and logged.";
    }
    throw new Error("Choose what to do.");
  });
}
