"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asStaff, type ActionState } from "@/lib/adminActions";
import { addDays, localDate } from "@/lib/queueRules";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function fields(form: FormData) {
  const type = form.get("type") === "workshop" ? "workshop" : "open";
  const start = String(form.get("start") ?? "");
  const end = String(form.get("end") ?? "");
  if (!TIME.test(start) || !TIME.test(end) || end <= start) throw new Error("Give a start and end time (end after start).");
  const cap = String(form.get("capacity") ?? "").trim();
  const capacity = cap ? Number(cap) : null;
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 0)) throw new Error("Spots must be a whole number.");
  return {
    type,
    start,
    end,
    title: String(form.get("title") ?? "").trim().slice(0, 120),
    programId: String(form.get("programId") ?? "") || null,
    capacity,
    printersLoading: form.get("printersLoading") === "on",
    notes: String(form.get("notes") ?? "").trim().slice(0, 500),
  };
}

function refresh() {
  revalidatePath("/operator/sessions");
  revalidatePath("/calendar");
  revalidatePath("/queue");
}

/** Adds one session, or the same session every week for a number of weeks. */
export async function addSessions(_: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const f = fields(form);
    const first = String(form.get("date") ?? "");
    if (!DATE.test(first) || first < localDate(new Date())) throw new Error("Choose a date from today on.");
    const weeks = Math.min(26, Math.max(1, Number(form.get("weeks") ?? 1) || 1));
    const batch = db().batch();
    for (let i = 0; i < weeks; i++) {
      batch.set(db().collection("sessions").doc(), { ...f, date: addDays(first, i * 7), cancelled: false, createdBy: actor.uid, createdByName: actor.name, createdAt: FieldValue.serverTimestamp() });
    }
    await batch.commit();
    refresh();
    return weeks === 1 ? "Session added." : `${weeks} weekly sessions added.`;
  });
}

export async function saveSession(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const f = fields(form);
    const date = String(form.get("date") ?? "");
    if (!DATE.test(date)) throw new Error("Choose a date.");
    await db().collection("sessions").doc(id).update({ ...f, date, cancelled: form.get("cancelled") === "on", updatedBy: actor.uid, updatedAt: FieldValue.serverTimestamp() });
    refresh();
    return "Saved.";
  });
}
