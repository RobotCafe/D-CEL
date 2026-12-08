"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { AccessError, assertMember } from "@/lib/session";
import type { ActionState } from "@/lib/adminActions";
import { sessionFromDoc } from "@/lib/sessions";
import { localDate } from "@/lib/queueRules";

/** Signs up for a workshop (within its spots) or RSVPs to open make time; again to cancel. */
export async function toggleSignup(sessionId: string): Promise<ActionState> {
  try {
    const { member } = await assertMember();
    const sref = db().collection("sessions").doc(sessionId);
    const ref = db().collection("signups").doc(`${sessionId}_${member.id}`);
    const msg = await db().runTransaction(async (tx) => {
      const [ssnap, mine, all] = await Promise.all([tx.get(sref), tx.get(ref), tx.get(db().collection("signups").where("session", "==", sessionId))]);
      if (!ssnap.exists) throw new Error("Session not found.");
      const s = sessionFromDoc(ssnap.id, ssnap.data()!);
      if (s.cancelled || s.date < localDate(new Date())) throw new Error("This session is not open for sign-up.");
      if (mine.exists) {
        tx.delete(ref);
        return s.type === "workshop" ? "Your place is cancelled." : "RSVP removed.";
      }
      if (s.type === "workshop" && s.capacity !== null && all.size >= s.capacity) throw new Error("This workshop is full.");
      tx.create(ref, { session: sessionId, member: member.id, memberName: member.name ?? member.email, kind: s.type === "workshop" ? "signup" : "rsvp", at: FieldValue.serverTimestamp() });
      return s.type === "workshop" ? "You are signed up." : "Thanks for letting us know.";
    });
    revalidatePath("/calendar");
    return { ok: msg };
  } catch (err) {
    if (err instanceof AccessError) return { error: err.message };
    if (err instanceof Error && !("digest" in err)) return { error: err.message };
    throw err;
  }
}
