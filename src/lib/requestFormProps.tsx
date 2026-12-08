import "server-only";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { contactDicesMarkdown } from "@/lib/content";
import { InlineMd } from "@/components/Markdownish";
import { materialOptions, printerVolumes } from "@/lib/requests";
import { allowance, memberJobs } from "@/lib/jobs";
import { formatHours } from "@/lib/requestRules";
import type { MaterialChoice } from "@/components/requests/RequestForm";

const numOrNull = (v: unknown) => (typeof v === "number" ? v : null);

/** Everything the request form reads from settings, materials and programs. */
export async function requestFormProps(memberId: string) {
  const [s, materials, programsSnap, mine, volumes] = await Promise.all([
    getSettings(),
    materialOptions(),
    db().collection("programs").get(),
    memberJobs(memberId),
    printerVolumes(),
  ]);
  const showGrams = s.showExactStockGrams === true;
  const prohibited = Array.isArray(s.prohibitedPrints) ? s.prohibitedPrints : [];
  const a = allowance(mine, s);

  return {
    materials: materials.map<MaterialChoice>((m) => ({ id: m.id, label: m.label, inStock: m.inStock, low: m.low, grams: showGrams ? m.gramsRemaining : null })),
    programs: programsSnap.docs
      .filter((d) => d.data().active !== false)
      .map((d) => ({ id: d.id, title: String(d.data().title ?? "Program") })),
    volumes,
    rates: { ratePerGram: numOrNull(s.ratePerGram), ratePerHour: numOrNull(s.ratePerHour), recoveryLineAmount: numOrNull(s.recoveryLineAmount) },
    maxUploadMb: numOrNull(s.maxUploadMb) ?? 50,
    prohibited: (
      <>
        {prohibited.length ? prohibited.join("; ") + "." : "The list is being drafted."} Anything else that looks unsafe is a
        conversation, not an automatic no.
      </>
    ),
    costNote: (
      <>
        {s.ratePerGram === null && s.ratePerHour === null ? "The board is still setting the rates, so there is no estimate yet. " : "(grams × per-gram rate + hours × hourly rate). "}
        The operator confirms the real amount after slicing, and you pay at the session. If cost is a problem, DICES bursaries are
        available: <InlineMd md={contactDicesMarkdown(s, "contact DICES")} />.
      </>
    ),
    capNote: (
      <p className="small muted" style={{ margin: 0 }}>
        {a.activeLimit !== null ? `This month: ${a.activeJobs} of ${a.activeLimit} print jobs active.` : ""}
        {a.gramsLeft !== null ? ` Personal allowance left: ${a.gramsLeft} g` : ""}
        {a.hoursLeft !== null ? `${a.gramsLeft !== null ? "," : " Personal allowance left:"} ${formatHours(a.hoursLeft)}` : ""}
        {a.gramsLeft !== null || a.hoursLeft !== null ? " (personal prints only; it does not roll over)." : ""}
      </p>
    ),
  };
}
