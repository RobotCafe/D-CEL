import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { sendMail, siteUrl } from "@/lib/email";
import { makeToken, readToken } from "@/lib/tokens";
import type { AgreementVersions } from "@/lib/agreements";

interface GuardianToken extends Record<string, unknown> {
  mid: string;
  email: string;
  versions: Partial<AgreementVersions>;
}

const THIRTY_DAYS = 30 * 24 * 60 * 60;

/** Emails the guardian a signed link to confirm the agreements for a member under 18. */
export async function sendGuardianRequest(opts: {
  memberId: string;
  memberName: string;
  guardianEmail: string;
  versions: Partial<AgreementVersions>;
  siteName: string;
}) {
  const token = makeToken({ mid: opts.memberId, email: opts.guardianEmail, versions: opts.versions }, THIRTY_DAYS);
  await sendMail({
    to: opts.guardianEmail,
    subject: `Please confirm ${opts.memberName}'s sign-up at the ${opts.siteName}`,
    paragraphs: [
      `Hello. ${opts.memberName} has signed up as a member of the ${opts.siteName}, run by the Denman Island Community Education Society (DICES), and gave your email address as their parent or guardian.`,
      "Members under 18 need a parent or guardian to confirm four agreements: the terms of use, the waiver and safety acknowledgement, the photo and media release, and the privacy notice. You can read each one, and confirm, at this link:",
      `${siteUrl()}/guardian/confirm?token=${encodeURIComponent(token)}`,
      "The link works for 30 days. If you do not know this person, you can ignore this email and nothing will happen.",
    ],
  });
  await db().collection("members").doc(opts.memberId).update({ guardianRequestSentAt: FieldValue.serverTimestamp() });
}

export function readGuardianToken(token: string): GuardianToken | null {
  const t = readToken<GuardianToken>(token);
  if (!t || typeof t.mid !== "string" || typeof t.email !== "string" || typeof t.versions !== "object") return null;
  return t;
}
