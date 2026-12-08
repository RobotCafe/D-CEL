"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { AccessError, actorOf, assertMember } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import type { ActionState } from "@/lib/adminActions";
import { OPEN_FOR_REVIEW, reviewOutcome, type DecisionKind, type RequestStatus } from "@/lib/requestRules";
import { addMessage, emailMemberDecision, requestFromDoc, setStatus } from "@/lib/requests";

function failure(err: unknown): ActionState {
  if (err instanceof AccessError) return { error: err.message };
  if (err instanceof Error && err.message && !("digest" in err)) return { error: err.message };
  throw err;
}

function messageOf(form: FormData, required: boolean, what: string) {
  const v = String(form.get("message") ?? "").trim();
  if (required && !v) throw new Error(what);
  if (v.length > 2000) throw new Error("The message is too long (2000 characters at most).");
  return v;
}

/**
 * Records one committee member's decision for the current round. Their latest
 * decision replaces their earlier one; the request's status follows from all
 * decisions in the round (see reviewOutcome). Members do not decide on their own requests.
 */
export async function decide(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await assertMember("committee");
    const actor = actorOf(session);
    const kind = String(form.get("kind") ?? "") as DecisionKind;
    if (!["approve", "changes", "decline"].includes(kind)) throw new Error("Choose approve, ask for changes or decline.");
    const message = messageOf(
      form,
      kind !== "approve",
      kind === "decline"
        ? "Declining is always explained: please give the reason and an alternative, such as a repair route or a better design."
        : "Please say what you would like changed.",
    );
    const s = await getSettings();
    const needed = Math.max(1, Number(s.approvalsPerRequest ?? 1));

    const ref = db().collection("requests").doc(id);
    const result = await db().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("Request not found.");
      const r = requestFromDoc(snap.id, snap.data()!);
      if (r.member === session.member.id) throw new Error("Someone else in the review group decides on your own request.");
      if (!OPEN_FOR_REVIEW.includes(r.status)) throw new Error("This request is not waiting for the group any more.");

      const decisionsSnap = await tx.get(db().collection("decisions").where("request", "==", id).where("round", "==", r.round));
      const decisions = decisionsSnap.docs.map((d) => ({ by: d.data().by as string, kind: d.data().kind as DecisionKind })).filter((d) => d.by !== session.member.id);
      decisions.push({ by: session.member.id, kind });
      const next: RequestStatus = reviewOutcome(decisions, needed);

      tx.set(db().collection("decisions").doc(`${id}_${r.round}_${session.member.id}`), {
        request: id,
        round: r.round,
        by: session.member.id,
        byName: actor.name,
        kind,
        reason: message || null,
        at: FieldValue.serverTimestamp(),
      });
      const approvals = decisions.filter((d) => d.kind === "approve").length;
      const text = message || (next === "approved" ? "Approved." : `Approved (${approvals} of ${needed} approvals).`);
      addMessage(tx, id, { by: session.member.id, byName: actor.name, side: "committee", text, decision: kind });
      if (kind === "approve" && r.purpose === "repair" && form.get("repairConfirmed") === "on") {
        tx.update(ref, { repairConfirmed: { by: session.member.id, byName: actor.name, at: FieldValue.serverTimestamp() } });
      }
      setStatus(tx, id, r.status, next, actor, next === "changes" || next === "declined" ? { reason: message } : next === "approved" ? { approvedAt: Date.now() } : {}, message || undefined);
      return { r, next, text };
    });

    if (result.next !== result.r.status && ["approved", "changes", "declined"].includes(result.next)) {
      await emailMemberDecision(result.r, result.next, result.next === "approved" ? message : result.text, s);
    }
    revalidatePath(`/review/${id}`);
    revalidatePath("/review");
    return { ok: result.next === "review" ? "Recorded. It needs more approvals." : "Recorded, and the member has been told." };
  } catch (err) {
    return failure(err);
  }
}

/** A committee question or comment that is not a decision. */
export async function postCommitteeMessage(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await assertMember("committee");
    const actor = actorOf(session);
    const message = messageOf(form, true, "Write a message first.");
    const ref = db().collection("requests").doc(id);
    const r = await db().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw new Error("Request not found.");
      const r = requestFromDoc(snap.id, snap.data()!);
      if (r.member === session.member.id) throw new Error("This is your own request: write from My requests instead.");
      addMessage(tx, id, { by: session.member.id, byName: actor.name, side: "committee", text: message });
      // The first word from the committee moves a new request into review.
      if (r.status === "submitted") setStatus(tx, id, "submitted", "review", actor);
      else tx.update(ref, { updatedAt: FieldValue.serverTimestamp() });
      return r;
    });
    await emailMemberDecision(r, "review", message, await getSettings());
    revalidatePath(`/review/${id}`);
    return { ok: "Sent to the member." };
  } catch (err) {
    return failure(err);
  }
}
