"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asStaff, type ActionState } from "@/lib/adminActions";
import { cashTotals } from "@/lib/cash";

/** Records the counted cash at the close of a session day. */
export async function recordCount(date: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Bad date.");
    const counted = Number(String(form.get("counted") ?? ""));
    if (!Number.isFinite(counted) || counted < 0) throw new Error("Enter the counted amount.");
    const t = await cashTotals(date);
    await db().collection("cashCounts").doc(date).set({
      date,
      float: t.float,
      taken: t.taken,
      expected: t.expected,
      counted,
      difference: Math.round((counted - t.expected) * 100) / 100,
      note: String(form.get("note") ?? "").trim().slice(0, 500) || null,
      by: actor.uid,
      byName: actor.name,
      at: FieldValue.serverTimestamp(),
    });
    revalidatePath("/operator/cash");
    return "Count saved.";
  });
}
