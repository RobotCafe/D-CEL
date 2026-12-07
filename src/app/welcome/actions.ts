"use server";
import { redirect } from "next/navigation";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { getSession, memberGate } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { AGREEMENTS, requiredVersions, type AgreementId } from "@/lib/agreements";
import { normaliseEmail, syncClaims } from "@/lib/members";
import { sendGuardianRequest } from "@/lib/guardian";

export interface GateFormState {
  error?: string;
  sent?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Records the member's agreements. One record per agreement and version, plus
 * the accepted versions on the member record (read by the gate and by rules).
 */
export async function acceptAgreements(_: GateFormState, form: FormData): Promise<GateFormState> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const m = session.member;
  const settings = await getSettings();
  const required = requiredVersions(settings.photoReleaseRequired !== false);

  const name = String(form.get("name") ?? "").trim();
  if (!name) return { error: "Please tell us your name." };
  if (name.length > 120) return { error: "Please use a shorter name." };

  const minorAnswer = form.get("isMinor");
  if (minorAnswer !== "yes" && minorAnswer !== "no") return { error: "Please tell us whether you are under 18." };
  const isMinor = minorAnswer === "yes";

  const ageGroups = Array.isArray(settings.ageGroups) ? settings.ageGroups : [];
  const ageGroup = String(form.get("ageGroup") ?? "");
  if (ageGroups.length && !ageGroups.includes(ageGroup)) return { error: "Please choose your age group." };

  const ticked = AGREEMENTS.filter((a) => form.get(`agree_${a.id}`) === "on").map((a) => a.id);
  const missing = (Object.keys(required) as AgreementId[]).filter((id) => !ticked.includes(id));
  if (missing.length) return { error: "Please tick each agreement to continue." };

  let guardianEmail: string | null = null;
  if (isMinor) {
    guardianEmail = normaliseEmail(String(form.get("guardianEmail") ?? ""));
    if (!EMAIL_RE.test(guardianEmail)) return { error: "Please give a parent or guardian's email address." };
    if (guardianEmail === m.email) return { error: "The guardian's email must be different from yours." };
  }

  const accepted = Object.fromEntries(ticked.map((id) => [id, AGREEMENTS.find((a) => a.id === id)!.version]));
  const guardianChanged = isMinor && guardianEmail !== m.guardianEmail;

  const batch = db().batch();
  for (const id of ticked) {
    const doc = AGREEMENTS.find((a) => a.id === id)!;
    batch.set(db().collection("agreements").doc(`${m.id}_${id}_v${doc.version}`), {
      member: m.id,
      document: id,
      title: doc.title,
      version: doc.version,
      acceptedAt: FieldValue.serverTimestamp(),
      acceptedByUid: session.uid,
      isMinor,
      guardian: isMinor ? { email: guardianEmail, confirmedAt: null } : null,
    });
  }
  batch.update(db().collection("members").doc(m.id), {
    name,
    isMinor,
    ageGroup: ageGroup || null,
    photoOptOut: form.get("photoOptOut") === "on",
    guardianEmail,
    agreed: accepted,
    ...(guardianChanged || !isMinor ? { guardianConfirmed: {} } : {}),
    agreementsUpdatedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
  await syncClaims(m.id);

  const after = await memberGate({ ...m, name, isMinor, agreed: accepted, guardianConfirmed: guardianChanged ? {} : m.guardianConfirmed });
  if (after.state === "waiting-for-guardian") {
    await sendGuardianRequest({ memberId: m.id, memberName: name, guardianEmail: guardianEmail!, versions: required, siteName: String(settings.siteName) });
    redirect("/welcome?sent=1");
  }
  redirect("/dashboard");
}

export async function resendGuardianEmail(): Promise<GateFormState> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const m = session.member;
  if (!m.isMinor || !m.guardianEmail) return { error: "There is no guardian email to send to." };
  const settings = await getSettings();
  await sendGuardianRequest({
    memberId: m.id,
    memberName: m.name ?? "A member",
    guardianEmail: m.guardianEmail,
    versions: requiredVersions(settings.photoReleaseRequired !== false),
    siteName: String(settings.siteName),
  });
  return { sent: `We sent the request again to ${m.guardianEmail}.` };
}
