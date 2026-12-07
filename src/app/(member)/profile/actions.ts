"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/firebase/admin";
import { assertMember } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { logDataRequest } from "@/lib/dataRequests";
import { adminEmails } from "@/lib/members";
import { sendMail, siteUrl } from "@/lib/email";

export interface ProfileState {
  ok?: string;
  error?: string;
}

export async function setPhotoOptOut(_: ProfileState, form: FormData): Promise<ProfileState> {
  const { member } = await assertMember();
  const optOut = form.get("photoOptOut") === "on";
  await db().collection("members").doc(member.id).update({ photoOptOut: optOut });
  revalidatePath("/profile");
  return { ok: optOut ? "Saved. We will not photograph you." : "Saved. You may appear in photos of sessions." };
}

export async function requestDeletion(_: ProfileState, form: FormData): Promise<ProfileState> {
  const { member } = await assertMember();
  if (form.get("confirm") !== "on") return { error: "Please tick the box to confirm." };
  if (member.isMinor) {
    return { error: "For a member under 18, a parent or guardian makes this request. Ask them to contact DICES." };
  }
  const open = await db().collection("dataRequests").where("member", "==", member.id).where("type", "==", "delete").where("status", "==", "open").limit(1).get();
  if (!open.empty) return { ok: "Your request is already with us." };
  const s = await getSettings();
  const days = Number(s.dataRequestResponseDays ?? 30);
  await logDataRequest(member, "delete", days, "open");
  const admins = await adminEmails();
  if (admins.length) {
    await sendMail({
      to: admins,
      subject: "A member asked to delete their account",
      paragraphs: [
        `${member.name ?? "A member"} asked to have their account deleted. Please answer within ${days} days.`,
        `${siteUrl()}/admin/data-requests`,
      ],
    });
  }
  revalidatePath("/profile");
  return { ok: `Your request is with us. We answer within ${days} days.` };
}
