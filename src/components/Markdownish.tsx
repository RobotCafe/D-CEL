import { marked } from "marked";

/** Renders short markdown we wrote (or that comes from admin settings) inline. */
export function InlineMd({ md }: { md: string }) {
  return <span dangerouslySetInnerHTML={{ __html: marked.parseInline(escapeHtml(md), { async: false }) }} />;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
