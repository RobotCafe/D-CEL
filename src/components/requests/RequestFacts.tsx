import type { PrintRequest } from "@/lib/requests";
import { formatDims, formatHours, formatMoney, purposeLabel } from "@/lib/requestRules";

/** The details of a request, shared by the member's and the committee's screens. */
export function RequestFacts({ r, programTitle }: { r: PrintRequest; programTitle?: string | null }) {
  return (
    <dl className="facts">
      <dt>Purpose</dt>
      <dd>{purposeLabel(r.purpose)}{programTitle ? ` (${programTitle})` : ""}</dd>
      {r.repair ? (
        <>
          <dt>Repair</dt>
          <dd>{[r.repair.object, r.repair.part].filter(Boolean).join(": ") || "No details given"}</dd>
        </>
      ) : null}
      <dt>Size</dt>
      <dd>
        {r.dims ? formatDims(r.dims) : "Not measured"}
        {r.fits === true ? " · fits the build volume" : r.fits === false ? " · too big for the build volume" : ""}
      </dd>
      <dt>Material</dt>
      <dd>{r.materialLabel || "To choose at the session"}</dd>
      <dt>Estimate</dt>
      <dd>
        {[r.estimateGrams !== null ? `${r.estimateGrams} g` : null, r.estimateHours !== null ? formatHours(r.estimateHours) : null].filter(Boolean).join(", ") ||
          "None given"}
        {r.costEstimate !== null ? ` · about ${formatMoney(r.costEstimate)}` : ""}
      </dd>
      <dt>Ticks</dt>
      <dd>Responsible use {r.responsibleUse ? "yes" : "no"} · layer preview {r.layerPreview ? "yes" : "no"}</dd>
      <dt>File</dt>
      <dd>{r.file?.name ?? "None"}</dd>
      {r.note ? (
        <>
          <dt>Note</dt>
          <dd style={{ whiteSpace: "pre-wrap" }}>{r.note}</dd>
        </>
      ) : null}
    </dl>
  );
}
