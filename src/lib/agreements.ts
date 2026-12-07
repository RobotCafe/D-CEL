// The four sign-up agreements. Raise a document's version whenever its text in
// src/content/agreements changes: every member then sees the gate again.
// Pure module: safe for client, server and tests.

export type AgreementId = "terms" | "waiver" | "photo" | "privacy";

export interface AgreementDoc {
  id: AgreementId;
  title: string;
  summary: string;
  version: number;
}

export const AGREEMENTS: AgreementDoc[] = [
  { id: "terms", title: "Terms of use and fair access", summary: "How we work together, showing up, fair access and responsible use.", version: 1 },
  { id: "waiver", title: "Waiver and safety acknowledgement", summary: "Printers are hot and have moving parts.", version: 1 },
  { id: "photo", title: "Photo and media release", summary: "Taking photos of printed objects, during and after printing, is allowed. We use them in the public gallery and to report to funders, with the print's statistics and never your name.", version: 1 },
  { id: "privacy", title: "Privacy notice", summary: "What we keep, why, and for how long.", version: 1 },
];

export const AGREEMENT_IDS = AGREEMENTS.map((a) => a.id);

export type AgreementVersions = Record<AgreementId, number>;

export function currentVersions(docs: AgreementDoc[] = AGREEMENTS): AgreementVersions {
  return Object.fromEntries(docs.map((d) => [d.id, d.version])) as AgreementVersions;
}

/**
 * The versions a member must have accepted. The photo release can be made
 * optional by the photoReleaseRequired setting (decided: required).
 */
export function requiredVersions(photoReleaseRequired: boolean): Partial<AgreementVersions> {
  const v: Partial<AgreementVersions> = currentVersions();
  if (!photoReleaseRequired) delete v.photo;
  return v;
}

/** The fields of a member record the gate looks at. */
export interface GateMember {
  agreed?: Partial<Record<AgreementId, number>>;
  isMinor?: boolean | null;
  /** Versions a guardian confirmed, for members under 18. */
  guardianConfirmed?: Partial<Record<AgreementId, number>>;
}

export type GateStatus =
  | { state: "ok" }
  | { state: "needs-agreement"; missing: AgreementId[] }
  | { state: "waiting-for-guardian"; missing: AgreementId[] };

/**
 * Decides whether a member may get past the agreement gate.
 * - Every agreement must be accepted at its current version.
 * - A member under 18 also needs a guardian's confirmation of every current version.
 * - A member whose age has not been answered has not finished the gate.
 */
export function gateStatus(m: GateMember | null | undefined, versions: Partial<AgreementVersions> = currentVersions()): GateStatus {
  const ids = Object.keys(versions) as AgreementId[];
  const missing = ids.filter((id) => (m?.agreed?.[id] ?? 0) !== versions[id]);
  if (missing.length > 0 || m?.isMinor === undefined || m?.isMinor === null) {
    return { state: "needs-agreement", missing: missing.length ? missing : ids };
  }
  if (m.isMinor) {
    const unconfirmed = ids.filter((id) => (m.guardianConfirmed?.[id] ?? 0) !== versions[id]);
    if (unconfirmed.length > 0) return { state: "waiting-for-guardian", missing: unconfirmed };
  }
  return { state: "ok" };
}
