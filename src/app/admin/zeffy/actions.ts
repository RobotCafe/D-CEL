"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asAdmin, type ActionState } from "@/lib/adminActions";
import { getSettings } from "@/lib/settings/store";
import { localDate } from "@/lib/queueRules";
import { handlePayment, recentPayments, recordMembership, zeffyConfigured } from "@/lib/zeffy";

/** Fetches the last week of Zeffy payments and handles any the webhook missed. */
export async function syncZeffy(): Promise<ActionState> {
  return asAdmin(async () => {
    if (!zeffyConfigured()) throw new Error("Set ZEFFY_API_KEY first (see HANDOVER).");
    const payments = await recentPayments(7);
    let fresh = 0;
    for (const p of payments) {
      const r = await handlePayment(p, "sync");
      if (r.result !== "already handled" && r.result !== "refund noted") fresh++;
    }
    revalidatePath("/admin/zeffy");
    return `Checked ${payments.length} payment${payments.length === 1 ? "" : "s"} from the last 7 days; ${fresh} new.`;
  });
}

/** Records a membership paid by cash or e-transfer. */
export async function addMembership(_: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const s = await getSettings();
    const email = String(form.get("email") ?? "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Give the member's email.");
    const tier = String(form.get("tier") ?? "").trim().slice(0, 60) || "Member";
    const amount = Number(form.get("amount"));
    if (!Number.isFinite(amount) || amount < 0) throw new Error("Give the amount received.");
    const method = ["cash", "etransfer", "cheque", "waived"].includes(String(form.get("method"))) ? String(form.get("method")) : "cash";
    const paidOn = /^\d{4}-\d{2}-\d{2}$/.test(String(form.get("paidOn"))) ? String(form.get("paidOn")) : localDate(new Date());
    const name = String(form.get("name") ?? "").trim().slice(0, 120) || null;
    await recordMembership({ email, name, tier, amount, method, paidOn, zeffyPaymentId: null, actor }, s);
    revalidatePath("/admin/zeffy");
    return `Membership recorded for ${name ?? email}.`;
  });
}

/** Marks a flagged payment as dealt with, with a note. */
export async function resolveFlag(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const note = String(form.get("note") ?? "").trim().slice(0, 500);
    if (!note) throw new Error("Say what was done.");
    await db().collection("zeffyPayments").doc(id).update({ resolved: { note, by: actor.uid, byName: actor.name, at: FieldValue.serverTimestamp() } });
    revalidatePath("/admin/zeffy");
    return "Marked as dealt with.";
  });
}
