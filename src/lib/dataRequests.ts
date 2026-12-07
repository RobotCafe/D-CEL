import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminAuth, db } from "@/lib/firebase/admin";
import type { Member } from "@/lib/members";
import type { Actor } from "@/lib/settings/store";

// Collections that hold a member's personal information, keyed by the field
// that points at the member. Later phases add requests, payments, checkIns...
// Keep this list complete: export and deletion both read it.
export const MEMBER_COLLECTIONS: { name: string; field: string; onDelete: "delete" | "keep-anonymous" }[] = [
  { name: "agreements", field: "member", onDelete: "delete" },
  { name: "dataRequests", field: "member", onDelete: "keep-anonymous" },
  { name: "roleChanges", field: "member", onDelete: "keep-anonymous" },
];

function plain(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
}

/** Everything we hold about a member, as plain JSON. */
export async function exportMemberData(member: Member) {
  const memberSnap = await db().collection("members").doc(member.id).get();
  const out: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    note: "Everything the Denman Creative Eco Lab holds about you in its database. Your sign-in identity is held by Google (Firebase Authentication).",
    profile: plain(memberSnap.data()),
  };
  for (const c of MEMBER_COLLECTIONS) {
    const snap = await db().collection(c.name).where(c.field, "==", member.id).get();
    out[c.name] = snap.docs.map((d) => ({ id: d.id, ...(plain(d.data()) as object) }));
  }
  return out;
}

export async function logDataRequest(member: Member, type: "export" | "delete", responseDays: number, status: "open" | "done") {
  const now = Date.now();
  const ref = db().collection("dataRequests").doc();
  await ref.set({
    member: member.id,
    memberName: member.name ?? member.email,
    memberEmail: member.email,
    isMinor: !!member.isMinor,
    type,
    status,
    receivedAt: FieldValue.serverTimestamp(),
    dueAt: Timestamp.fromMillis(now + responseDays * 24 * 60 * 60 * 1000),
    answeredBy: status === "done" ? "self-service" : null,
    answeredAt: status === "done" ? FieldValue.serverTimestamp() : null,
    outcome: status === "done" ? "Downloaded by the member from their profile" : null,
  });
  return ref.id;
}

/**
 * Carries out a deletion: removes personal information and keeps only what
 * accounting and reports need, with no name. Photos of objects are kept.
 */
export async function deleteMemberData(requestId: string, actor: Actor, note: string) {
  const reqRef = db().collection("dataRequests").doc(requestId);
  const req = await reqRef.get();
  if (!req.exists || req.data()?.type !== "delete") throw new Error("Request not found.");
  if (req.data()?.status !== "open") throw new Error("This request was already answered.");
  const memberId = req.data()!.member as string;
  const mref = db().collection("members").doc(memberId);
  const msnap = await mref.get();
  const authUids: string[] = msnap.data()?.authUids ?? [memberId];

  for (const c of MEMBER_COLLECTIONS) {
    const snap = await db().collection(c.name).where(c.field, "==", memberId).get();
    for (const d of snap.docs) {
      if (c.onDelete === "delete") await d.ref.delete();
      else await d.ref.update({ memberName: "Deleted member", memberEmail: FieldValue.delete() });
    }
  }
  // Keep a nameless stub so counts and statistics (age group, roles held) still add up.
  await mref.set({
    deleted: true,
    deletedAt: FieldValue.serverTimestamp(),
    ageGroup: msnap.data()?.ageGroup ?? null,
    isMinor: msnap.data()?.isMinor ?? null,
    roles: [],
    authUids: [],
  });
  for (const uid of authUids) {
    try {
      await adminAuth().deleteUser(uid);
    } catch {
      // Already gone.
    }
  }
  await reqRef.update({
    status: "done",
    answeredBy: actor.uid,
    answeredByName: actor.name,
    answeredAt: FieldValue.serverTimestamp(),
    outcome: note || "Personal information deleted; nameless records kept for accounting and reports.",
  });
}
