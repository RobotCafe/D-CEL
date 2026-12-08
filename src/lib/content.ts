import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { marked } from "marked";
import type { Settings } from "@/lib/settings/definitions";
import type { AgreementId } from "@/lib/agreements";

function days(v: unknown, placeholder: string): string {
  return typeof v === "number" ? `${v} day${v === 1 ? "" : "s"}` : `[${placeholder}]`;
}

/** Markdown link for "Contact DICES", from the bursaryContact setting. */
export function contactDicesMarkdown(s: Settings, text = "Contact DICES"): string {
  const c = typeof s.bursaryContact === "string" ? s.bursaryContact.trim() : "";
  if (!c) return `${text} [contact details to be added]`;
  if (/^https?:\/\//.test(c)) return `[${text}](${c})`;
  if (c.includes("@")) return `[${text}](mailto:${c})`;
  return `${text} (${c})`;
}

/** Values for the {{tokens}} in content files. Texts read from settings, never typed in. */
function tokens(s: Settings): Record<string, string> {
  const prohibited = Array.isArray(s.prohibitedPrints) ? s.prohibitedPrints : [];
  return {
    holdPeriodDays: days(s.holdPeriodDays, "hold period to be set"),
    dataRequestResponseDays: days(s.dataRequestResponseDays, "time to be set"),
    retentionFilesDays: days(s.retentionFilesDays, "retention period to be set by the board"),
    retentionPhotosDays: days(s.retentionPhotosDays, "retention period to be set by the board"),
    retentionYouthRecordsDays: days(s.retentionYouthRecordsDays, "retention period to be set by the board"),
    uncollectedRule: s.uncollectedCountsAndCharged
      ? "A job released this way still counts against your allowance, and the charge for it stands."
      : "A job released this way is credited back to your allowance and is not charged.",
    prohibitedList: prohibited.length ? prohibited.map((p) => `- ${p}`).join("\n") : "- [list to be set]",
    contactDices: contactDicesMarkdown(s),
  };
}

export function interpolate(md: string, s: Settings): string {
  const t = tokens(s);
  return md.replace(/\{\{(\w+)\}\}/g, (m, key) => t[key] ?? m);
}

/** An agreement's text as HTML, with settings filled in. Content is ours, not user input. */
export async function agreementHtml(id: AgreementId, s: Settings): Promise<string> {
  const file = path.join(process.cwd(), "src", "content", "agreements", `${id}.md`);
  const md = await readFile(file, "utf8");
  return marked.parse(interpolate(md, s), { async: false });
}

/** A public content page (design rules, starter pack) as HTML. Content is ours, not user input. */
export async function pageHtml(name: "design-rules" | "starter-pack", s: Settings): Promise<string> {
  const file = path.join(process.cwd(), "src", "content", "pages", `${name}.md`);
  const md = await readFile(file, "utf8");
  return marked.parse(interpolate(md, s), { async: false });
}
