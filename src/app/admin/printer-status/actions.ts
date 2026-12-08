"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/firebase/admin";
import { asAdmin, asStaff, type ActionState } from "@/lib/adminActions";
import { writeSummary } from "@/lib/summary";

/** Recomputes the public totals now (the daily task also does this). */
export async function recomputeSummary(): Promise<ActionState> {
  return asAdmin(async () => {
    const t = await writeSummary();
    revalidatePath("/admin/printer-status");
    revalidatePath("/impact");
    revalidatePath("/");
    return `Updated: ${t.printsDone} prints, ${t.plasticKg} kg, ${t.confirmedRepairs} confirmed repairs.`;
  });
}

/** Clears the print finished/failed alerts from the list. */
export async function clearAlerts(): Promise<ActionState> {
  return asStaff(["operator"], async () => {
    const snap = await db().collection("printerAlerts").where("seen", "==", false).limit(200).get();
    const batch = db().batch();
    snap.docs.forEach((d) => batch.update(d.ref, { seen: true }));
    await batch.commit();
    revalidatePath("/admin/printer-status");
    revalidatePath("/operator");
    return "Cleared.";
  });
}
