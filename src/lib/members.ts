import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminAuth, db } from "@/lib/firebase/admin";
import { AGREEMENT_IDS, currentVersions, type AgreementId } from "@/lib/agreements";
import { isRole, type Role, type VolunteerStage } from "@/lib/roles";

export interface Member {
  id: string;
  authUids: string[];
  email: string;
  name: string | null;
  roles: Role[];
  isMinor: boolean | null;
  guardianEmail: string | null;
  agreed: Partial<Record<AgreementId, number>>;
  guardianConfirmed: Partial<Record<AgreementId, number>>;
  photoOptOut: boolean;
  ageGroup: string | null;
  orientationDate: string | null;
  volunteerStage: VolunteerStage | null;
  zeffyContactId: string | null;
  membership: Membership | null;
  createdAt: Timestamp | null;
  deleted?: boolean;
}

/** Club membership, from Zeffy or recorded by hand. Dates are YYYY-MM-DD (Vancouver). */
export interface Membership {
  tier: string;
  status: string;
  since: string;
  renewsOn: string;
  lastPaidOn: string;
  method: string;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function memberFromDoc(id: string, d: FirebaseFirestore.DocumentData): Member {
  return {
    id,
    authUids: d.authUids ?? [id],
    email: d.email ?? "",
    name: d.name ?? null,
    roles: (d.roles ?? []).filter(isRole),
    isMinor: d.isMinor ?? null,
    guardianEmail: d.guardianEmail ?? null,
    agreed: d.agreed ?? {},
    guardianConfirmed: d.guardianConfirmed ?? {},
    photoOptOut: !!d.photoOptOut,
    ageGroup: d.ageGroup ?? null,
    orientationDate: d.orientationDate ?? null,
    volunteerStage: d.volunteerStage ?? null,
    zeffyContactId: d.zeffyContactId ?? null,
    membership: d.membership ?? null,
    createdAt: d.createdAt ?? null,
    deleted: !!d.deleted,
  };
}

/** Finds the member record for a sign-in uid: by id first, then by linked uid. */
export async function findMemberByUid(uid: string): Promise<Member | null> {
  const direct = await db().collection("members").doc(uid).get();
  if (direct.exists) return memberFromDoc(direct.id, direct.data()!);
  const linked = await db().collection("members").where("authUids", "array-contains", uid).limit(1).get();
  if (!linked.empty) return memberFromDoc(linked.docs[0].id, linked.docs[0].data());
  return null;
}

function bootstrapAdmins(): string[] {
  return (process.env.ADMIN_BOOTSTRAP_EMAILS ?? "")
    .split(",")
    .map(normaliseEmail)
    .filter(Boolean);
}

/**
 * Called after every sign-in. Creates the member record on first sign-in,
 * matched by email so Google and email sign-in lead to one record, and applies
 * any open invitations (roles granted by the admin who invited).
 * Signing up on its own never grants a role.
 */
export async function ensureMember(uid: string, emailRaw: string, displayName: string | null): Promise<Member> {
  const email = normaliseEmail(emailRaw);
  const members = db().collection("members");

  let member = await findMemberByUid(uid);
  if (!member) {
    const byEmail = await members.where("email", "==", email).limit(1).get();
    if (!byEmail.empty) {
      // Same person, new sign-in method: link this uid to the existing record.
      const doc = byEmail.docs[0];
      await doc.ref.update({ authUids: FieldValue.arrayUnion(uid) });
      member = memberFromDoc(doc.id, { ...doc.data(), authUids: [...(doc.data().authUids ?? []), uid] });
    }
  }

  if (!member) {
    await members.doc(uid).set({
      authUids: [uid],
      email,
      name: displayName || null,
      roles: [],
      isMinor: null,
      guardianEmail: null,
      agreed: {},
      guardianConfirmed: {},
      photoOptOut: false,
      ageGroup: null,
      orientationDate: null,
      volunteerStage: null,
      zeffyContactId: null,
      createdAt: FieldValue.serverTimestamp(),
      lastSignInAt: FieldValue.serverTimestamp(),
    });
    member = memberFromDoc(uid, { email, name: displayName || null, authUids: [uid] });

    if (bootstrapAdmins().includes(email)) {
      await grantRoles(member, ["admin"], { uid: "system", name: "System (first admin)" }, "Listed in ADMIN_BOOTSTRAP_EMAILS");
      member.roles = ["admin"];
    }
  } else {
    await members.doc(member.id).update({ lastSignInAt: FieldValue.serverTimestamp() });
  }

  // Apply open invitations for this email.
  const invites = await db().collection("invites").where("email", "==", email).where("acceptedAt", "==", null).get();
  for (const inv of invites.docs) {
    const data = inv.data();
    const roles = (data.roles ?? []).filter(isRole) as Role[];
    if (roles.length) {
      await grantRoles(member, roles, { uid: data.invitedBy, name: data.invitedByName }, "Invitation");
      member.roles = Array.from(new Set([...member.roles, ...roles]));
    }
    await inv.ref.update({ acceptedAt: FieldValue.serverTimestamp(), memberId: member.id });
  }

  await syncAgreementVersions();
  return member;
}

async function grantRoles(member: Member, roles: Role[], actor: { uid: string; name: string }, note: string) {
  const ref = db().collection("members").doc(member.id);
  const toAdd = roles.filter((r) => !member.roles.includes(r));
  if (toAdd.length === 0) return;
  const batch = db().batch();
  batch.update(ref, { roles: FieldValue.arrayUnion(...toAdd) });
  for (const role of toAdd) {
    batch.create(db().collection("roleChanges").doc(), {
      member: member.id,
      memberName: member.name ?? member.email,
      role,
      action: "granted",
      by: actor.uid,
      byName: actor.name,
      note,
      at: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
  await syncClaims(member.id);
}

/**
 * Copies a member's roles and gate state into Firebase custom claims on every
 * linked sign-in, so Firestore and Storage rules can check them.
 */
export async function syncClaims(memberId: string) {
  const snap = await db().collection("members").doc(memberId).get();
  if (!snap.exists) return;
  const m = memberFromDoc(snap.id, snap.data()!);
  for (const uid of m.authUids) {
    await adminAuth().setCustomUserClaims(uid, { mid: m.id, roles: m.roles });
  }
}

/**
 * Publishes the current agreement versions where Firestore rules can read them
 * (config/agreements), so rules refuse accounts whose agreements are out of date.
 */
let syncedVersions = "";
export async function syncAgreementVersions() {
  const v = currentVersions();
  const key = JSON.stringify(v);
  if (key === syncedVersions) return;
  const ref = db().doc("config/agreements");
  const snap = await ref.get();
  if (JSON.stringify(snap.data()?.versions) !== key) {
    await ref.set({ versions: v, ids: AGREEMENT_IDS, updatedAt: FieldValue.serverTimestamp() });
  }
  syncedVersions = key;
}

/** Email addresses of every admin, for notifications. */
export async function adminEmails(): Promise<string[]> {
  const snap = await db().collection("members").where("roles", "array-contains", "admin").get();
  return snap.docs.map((d) => d.data().email).filter((e): e is string => typeof e === "string" && e.length > 0);
}
