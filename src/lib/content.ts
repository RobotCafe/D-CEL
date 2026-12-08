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
  if (c.includes("@")) return `${text} at [${c}](mailto:${c})`;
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

export interface AgreementSection {
  id: string;
  title: string;
  short: string | null;
  html: string;
}

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Lists whose every item starts with a bold lead ("**No experts.** ...") become tiles. */
function tileLists(html: string): string {
  return html.replace(/<ul>\n?([\s\S]*?)<\/ul>/g, (all, inner: string) => {
    const items = inner.match(/<li>[\s\S]*?<\/li>/g) ?? [];
    return items.length >= 2 && items.every((li) => li.startsWith("<li><strong>")) ? `<ul class="points">\n${inner}</ul>` : all;
  });
}

/**
 * An agreement split into its sections, for the interactive reading view.
 * A section may open with "> In short: ..." which becomes its one-line summary.
 */
export async function agreementSections(id: AgreementId, s: Settings): Promise<{ intro: string; sections: AgreementSection[]; minutes: number }> {
  const file = path.join(process.cwd(), "src", "content", "agreements", `${id}.md`);
  const md = interpolate(await readFile(file, "utf8"), s);
  const parts = md.split(/^## /m);
  const render = (x: string) => tileLists(marked.parse(x, { async: false }));
  const sections = parts.slice(1).map((p) => {
    const nl = p.indexOf("\n");
    const title = (nl < 0 ? p : p.slice(0, nl)).trim();
    let body = nl < 0 ? "" : p.slice(nl + 1);
    let short: string | null = null;
    const m = body.match(/^\s*> In short:\s*(.+)\n/);
    if (m) {
      short = m[1].trim();
      body = body.slice(m[0].length);
    }
    return { id: slug(title), title, short, html: render(body) };
  });
  const words = md.split(/\s+/).length;
  return { intro: render(parts[0]), sections, minutes: Math.max(1, Math.round(words / 220)) };
}
