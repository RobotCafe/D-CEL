import "server-only";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { contactDicesMarkdown } from "@/lib/content";
import { InlineMd } from "@/components/Markdownish";
import { isActive, materialOptions, memberRequests } from "@/lib/requests";
import type { MaterialChoice } from "@/components/requests/RequestForm";

const numOrNull = (v: unknown) => (typeof v === "number" ? v : null);

/** Everything the request form reads from settings, materials and programs. */
export async function requestFormProps(memberId: string) {
  const [s, materials, programsSnap, mine] = await Promise.all([
    getSettings(),
    materialOptions(),
    db().collection("programs").get(),
    memberRequests(memberId),
  ]);
  const showGrams = s.showExactStockGrams === true;
  const prohibited = Array.isArray(s.prohibitedPrints) ? s.prohibitedPrints : [];
  const cap = numOrNull(s.activeJobsPerMember);
  const active = mine.filter(isActive).length;

  return {
    materials: materials.map<MaterialChoice>((m) => ({ id: m.id, label: m.label, inStock: m.inStock, low: m.low, grams: showGrams ? m.gramsRemaining : null })),
    programs: programsSnap.docs
      .filter((d) => d.data().active !== false)
      .map((d) => ({ id: d.id, title: String(d.data().title ?? "Program") })),
    volume: { x: numOrNull(s.buildVolumeXMm), y: numOrNull(s.buildVolumeYMm), z: numOrNull(s.buildVolumeZMm) },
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
    capNote:
      cap !== null ? (
        <p className="small muted" style={{ margin: 0 }}>
          You have {active} active request{active === 1 ? "" : "s"}. The limit is {cap} active job{cap === 1 ? "" : "s"} at a time
          {typeof s.monthlyAllowanceGrams === "number" ? `, and ${s.monthlyAllowanceGrams} g a month for personal prints` : ""}.
        </p>
      ) : null,
  };
}
