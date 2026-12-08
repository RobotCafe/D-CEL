import { statusInfo } from "@/lib/requestRules";

export function StatusPill({ status }: { status: string }) {
  const s = statusInfo(status);
  const cls = s.tone === "ok" ? "pill" : `pill ${s.tone}`;
  return <span className={cls}>{s.label}</span>;
}
