"use server";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { readGuardianToken } from "@/lib/guardian";
import { syncClaims } from "@/lib/members";
import type { AgreementId } from "@/lib/agreements";

export interface ConfirmState {
  done?: boolean;
  error?: string;
}

/** Records a guardian's confirmation, from the signed link in their email. */
export async function confirmAsGuardian(token: string, _: ConfirmState, form: FormData): Promise<ConfirmState> {
  const t = readGuardianToken(token);
  if (!t) return { error: "This link has expired or is not valid. Ask the member to send a new one." };
  const guardianName = String(form.get("guardianName") ?? "").trim();
  if (!guardianName) return { error: "Please give your name." };

  const ref = db().collection("members").doc(t.mid);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.guardianEmail !== t.email) {
    return { error: "This link is no longer current. Ask the member to send a new one." };
  }

  const batch = db().batch();
  batch.update(ref, {
    guardianConfirmed: t.versions,
    guardianName,
    guardianConfirmedAt: FieldValue.serverTimestamp(),
  });
  for (const [id, version] of Object.entries(t.versions) as [AgreementId, number][]) {
    batch.set(
      db().collection("agreements").doc(`${t.mid}_${id}_v${version}`),
      { guardian: { email: t.email, name: guardianName, confirmedAt: FieldValue.serverTimestamp() } },
      { merge: true },
    );
  }
  await batch.commit();
  await syncClaims(t.mid);
  return { done: true };
}
