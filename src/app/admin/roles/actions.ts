"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asAdmin, type ActionState } from "@/lib/adminActions";
import { ROLE_IDS, VOLUNTEER_STAGES, isRole, roleLabel, type Role } from "@/lib/roles";
import { memberFromDoc, normaliseEmail, syncClaims } from "@/lib/members";
import { getSettings } from "@/lib/settings/store";
import { sendMail, siteUrl } from "@/lib/email";

/** Sets a member's roles. Each grant and removal is logged in roleChanges. */
export async function saveMemberRoles(memberId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const ref = db().collection("members").doc(memberId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Member not found.");
    const m = memberFromDoc(snap.id, snap.data()!);
    const next = form.getAll("roles").filter(isRole) as Role[];

    if (m.roles.includes("admin") && !next.includes("admin")) {
      const admins = await db().collection("members").where("roles", "array-contains", "admin").get();
      if (admins.size <= 1) throw new Error("This is the only admin. Make someone else an admin first.");
    }

    const stageRaw = String(form.get("volunteerStage") ?? "");
    const stage = VOLUNTEER_STAGES.some((s) => s.id === stageRaw) ? stageRaw : null;
    const orientation = String(form.get("orientationDate") ?? "").trim();
    if (orientation && !/^\d{4}-\d{2}-\d{2}$/.test(orientation)) throw new Error("Orientation date must be a date.");
    const settings = await getSettings();
    const groups = Array.isArray(settings.ageGroups) ? settings.ageGroups : [];
    const ageRaw = String(form.get("ageGroup") ?? "");
    const ageGroup = groups.includes(ageRaw) ? ageRaw : m.ageGroup;

    const granted = next.filter((r) => !m.roles.includes(r));
    const removed = m.roles.filter((r) => !next.includes(r));
    const batch = db().batch();
    batch.update(ref, {
      roles: ROLE_IDS.filter((r) => next.includes(r)),
      volunteerStage: next.includes("volunteer") ? stage ?? "application" : null,
      orientationDate: orientation || null,
      ageGroup,
    });
    for (const [role, action] of [...granted.map((r) => [r, "granted"]), ...removed.map((r) => [r, "removed"])] as [Role, string][]) {
      batch.create(db().collection("roleChanges").doc(), {
        member: m.id,
        memberName: m.name ?? m.email,
        role,
        action,
        by: actor.uid,
        byName: actor.name,
        note: null,
        at: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    await syncClaims(m.id);
    revalidatePath("/admin/roles");
    const changes = [...granted.map((r) => `granted ${roleLabel(r)}`), ...removed.map((r) => `removed ${roleLabel(r)}`)];
    return changes.length ? `Saved: ${changes.join(", ")}.` : "Saved.";
  });
}

/** Emails an invitation. Roles chosen here are granted when they first sign in. */
export async function inviteMember(_: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const email = normaliseEmail(String(form.get("email") ?? ""));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter an email address.");
    const roles = form.getAll("roles").filter(isRole) as Role[];
    const name = String(form.get("name") ?? "").trim();
    const settings = await getSettings();
    await db().collection("invites").add({
      email,
      name: name || null,
      roles,
      invitedBy: actor.uid,
      invitedByName: actor.name,
      createdAt: FieldValue.serverTimestamp(),
      acceptedAt: null,
    });
    const { sent } = await sendMail({
      to: email,
      subject: `You are invited to the ${settings.siteName}`,
      paragraphs: [
        `Hello${name ? ` ${name}` : ""}. ${actor.name} invited you to join the ${settings.siteName} on Denman Island: a place to make, repair and learn together, run by DICES.`,
        "Sign in with this email address to accept. You will be asked to read and agree to four short texts first.",
        `${siteUrl()}/sign-in?email=${encodeURIComponent(email)}`,
        ...(roles.length ? [`When you sign in you will also have these roles: ${roles.map(roleLabel).join(", ")}.`] : []),
      ],
    });
    revalidatePath("/admin/roles");
    return sent ? `Invitation sent to ${email}.` : `Invitation saved for ${email}. Email is not set up yet, so the message was only logged on the server.`;
  });
}
