import "server-only";
import { Resend } from "resend";

export function siteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function escape(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

interface Mail {
  to: string | string[];
  subject: string;
  /** Plain paragraphs. A paragraph that is a bare URL becomes a button. */
  paragraphs: string[];
}

/**
 * Sends one email through Resend. Without RESEND_API_KEY (local development)
 * the email is printed to the server log instead, so flows can be tried.
 */
export async function sendMail({ to, subject, paragraphs }: Mail): Promise<{ sent: boolean }> {
  const text = paragraphs.join("\n\n");
  const html = `<div style="font-family:Inter,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1F2421;max-width:560px">${paragraphs
    .map((p) =>
      /^https?:\/\/\S+$/.test(p)
        ? `<p><a href="${escape(p)}" style="display:inline-block;background:#2F6B4F;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:600">Open the link</a></p><p style="font-size:13px;color:#4b524d">Or paste this address into your browser: ${escape(p)}</p>`
        : `<p>${escape(p)}</p>`,
    )
    .join("")}</div>`;

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email not sent: RESEND_API_KEY missing]\nTo: ${to}\nSubject: ${subject}\n\n${text}`);
    return { sent: false };
  }
  const from = process.env.EMAIL_FROM || "Denman Creative Eco Lab <onboarding@resend.dev>";
  const { error } = await new Resend(key).emails.send({ from, to, subject, text, html });
  if (error) {
    console.error("Resend error", error);
    throw new Error("The email could not be sent. Please try again.");
  }
  return { sent: true };
}
