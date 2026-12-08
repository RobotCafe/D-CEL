import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminAuth, db } from "@/lib/firebase/admin";
import type { Member } from "@/lib/members";
import type { Actor } from "@/lib/settings/store";
import { deleteRequestFiles } from "@/lib/requests";

// Collections that hold a member's personal information, keyed by the field
// that points at the member.
// Keep this list complete: export and deletion both read it. "keep-anonymous"
// keeps the record for accounting and reports and overwrites the listed fields.
export const MEMBER_COLLECTIONS: {
  name: string;
  field: string;
  onDelete: "delete" | "keep-anonymous";
  anonymise?: Record<string, unknown>;
}[] = [
  { name: "agreements", field: "member", onDelete: "delete" },
  { name: "dataRequests", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member", memberEmail: null } },
  { name: "roleChanges", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member", memberEmail: null } },
  // Requests keep their title, purpose and numbers for the statistics; the note,
  // repair details, file and conversation go.
  { name: "requests", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member", note: "", repair: null, file: null } },
  { name: "jobs", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member" } },
  // Payments are kept for the bookkeeping period, without the name.
  { name: "payments", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member" } },
  { name: "checkIns", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member" } },
  { name: "signups", field: "member", onDelete: "delete" },
  // Zeffy payments and memberships: kept for the bookkeeping period, without the name.
  { name: "zeffyPayments", field: "member", onDelete: "keep-anonymous", anonymise: { contactId: null } },
  { name: "memberships", field: "member", onDelete: "keep-anonymous", anonymise: { memberName: "Deleted member" } },
  // Decisions the member made as a committee member.
  { name: "decisions", field: "by", onDelete: "keep-anonymous", anonymise: { byName: "Deleted member", reason: null } },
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
  // The conversation on each of the member's requests.
  const messages: Record<string, unknown[]> = {};
  for (const r of (out.requests as { id: string }[]) ?? []) {
    const snap = await db().collection("requests").doc(r.id).collection("messages").orderBy("at", "asc").get();
    messages[r.id] = snap.docs.map((d) => {
      const m = d.data();
      return { side: m.side, text: m.text, decision: m.decision ?? null, at: plain(m.at) };
    });
  }
  out.requestMessages = messages;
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
      else await d.ref.update(c.anonymise ?? {});
      if (c.name === "requests") {
        const msgs = await d.ref.collection("messages").get();
        await Promise.all(msgs.docs.map((m) => m.ref.delete()));
        await deleteRequestFiles(d.id);
      }
    }
  }
  // Messages the member wrote as a committee member on other people's requests.
  const written = await db().collectionGroup("messages").where("by", "==", memberId).get();
  await Promise.all(written.docs.map((m) => m.ref.update({ byName: "Deleted member" })));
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
