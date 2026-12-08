import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp, type Transaction } from "firebase-admin/firestore";
import { bucket, db } from "@/lib/firebase/admin";
import { makeToken, readToken } from "@/lib/tokens";
import { sendMail, siteUrl } from "@/lib/email";
import { materialLabel } from "@/lib/adminCollections";
import type { Settings } from "@/lib/settings/definitions";
import type { Actor } from "@/lib/settings/store";
import {
  CLOSED_STATUSES,
  fileFormat,
  purposeLabel,
  statusInfo,
  type BuildVolume,
  type Dimensions,
  type DecisionKind,
  type RequestStatus,
} from "@/lib/requestRules";

// Print requests live in the Montreal database. The file itself goes to the US
// bucket under printFiles/<request id>/, never under a member's name.

export interface StoredFile {
  path: string;
  name: string;
  size: number;
  format: string;
}

export interface PrintRequest {
  id: string;
  member: string;
  memberName: string;
  title: string;
  purpose: string;
  programId: string | null;
  note: string;
  repair: { object: string; part: string; photo: StoredFile | null } | null;
  repairConfirmed: { by: string; byName: string } | null;
  file: StoredFile | null;
  dims: Dimensions | null;
  fits: boolean | null;
  materialId: string | null;
  materialLabel: string;
  estimateGrams: number | null;
  estimateHours: number | null;
  costEstimate: number | null;
  responsibleUse: boolean;
  layerPreview: boolean;
  status: RequestStatus;
  round: number;
  reason: string | null;
  finalCost: number | null;
  holdEnds: string | null;
  currentJob: string | null;
  createdAt: Date | null;
  statusAt: Date | null;
}

export interface Message {
  id: string;
  by: string;
  byName: string;
  side: "member" | "committee";
  text: string;
  decision: DecisionKind | null;
  at: Date | null;
}

const toDate = (v: unknown) => (v instanceof Timestamp ? v.toDate() : null);

export function requestFromDoc(id: string, d: FirebaseFirestore.DocumentData): PrintRequest {
  return {
    id,
    member: d.member,
    memberName: d.memberName ?? "",
    title: d.title ?? "",
    purpose: d.purpose ?? "personal",
    programId: d.programId ?? null,
    note: d.note ?? "",
    repair: d.repair ?? null,
    repairConfirmed: d.repairConfirmed ? { by: d.repairConfirmed.by, byName: d.repairConfirmed.byName } : null,
    file: d.file ?? null,
    dims: d.dims ?? null,
    fits: d.fits ?? null,
    materialId: d.materialId ?? null,
    materialLabel: d.materialLabel ?? "",
    estimateGrams: d.estimateGrams ?? null,
    estimateHours: d.estimateHours ?? null,
    costEstimate: d.costEstimate ?? null,
    responsibleUse: !!d.responsibleUse,
    layerPreview: !!d.layerPreview,
    status: d.status,
    round: d.round ?? 1,
    reason: d.reason ?? null,
    finalCost: typeof d.finalCost === "number" ? d.finalCost : null,
    holdEnds: d.holdEnds ?? null,
    currentJob: d.currentJob ?? null,
    createdAt: toDate(d.createdAt),
    statusAt: toDate(d.statusAt),
  };
}

const requests = () => db().collection("requests");

export async function getRequest(id: string): Promise<PrintRequest | null> {
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return null;
  const snap = await requests().doc(id).get();
  return snap.exists ? requestFromDoc(snap.id, snap.data()!) : null;
}

const newestFirst = (a: PrintRequest, b: PrintRequest) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
const oldestFirst = (a: PrintRequest, b: PrintRequest) => -newestFirst(a, b);

/** A member's own requests, newest first. */
export async function memberRequests(memberId: string): Promise<PrintRequest[]> {
  const snap = await requests().where("member", "==", memberId).limit(200).get();
  return snap.docs.map((d) => requestFromDoc(d.id, d.data())).sort(newestFirst);
}

export function isActive(r: PrintRequest) {
  return !CLOSED_STATUSES.includes(r.status);
}

/** Requests in the given statuses, oldest first (the committee works in order). */
export async function requestsInStatus(statuses: RequestStatus[]): Promise<PrintRequest[]> {
  const snap = await requests().where("status", "in", statuses).limit(300).get();
  return snap.docs.map((d) => requestFromDoc(d.id, d.data())).sort(oldestFirst);
}

export async function requestMessages(id: string): Promise<Message[]> {
  const snap = await requests().doc(id).collection("messages").orderBy("at", "asc").limit(500).get();
  return snap.docs.map((d) => {
    const m = d.data();
    return { id: d.id, by: m.by, byName: m.byName, side: m.side, text: m.text, decision: m.decision ?? null, at: toDate(m.at) };
  });
}

/** Decisions in the current round, for the committee screen and the outcome. */
export async function roundDecisions(id: string, round: number) {
  const snap = await db().collection("decisions").where("request", "==", id).where("round", "==", round).get();
  return snap.docs.map((d) => d.data() as { by: string; byName: string; kind: DecisionKind; reason: string });
}

// ---------------------------------------------------------------------------
// Materials

export interface MaterialOption {
  id: string;
  label: string;
  inStock: boolean;
  low: boolean;
  gramsRemaining: number | null;
}

/** Active materials, with whether each has stock left. */
export async function materialOptions(): Promise<MaterialOption[]> {
  const snap = await db().collection("materials").get();
  return snap.docs
    .map((d) => d.data() as Record<string, unknown> & { active?: boolean })
    .map((m, i) => ({ m, id: snap.docs[i].id }))
    .filter(({ m }) => m.active !== false)
    .map(({ m, id }) => {
      const grams = typeof m.gramsRemaining === "number" ? m.gramsRemaining : null;
      const threshold = typeof m.lowStockThresholdGrams === "number" ? m.lowStockThresholdGrams : null;
      return {
        id,
        label: materialLabel(m),
        inStock: grams !== null && grams > 0,
        low: grams !== null && threshold !== null && grams > 0 && grams <= threshold,
        gramsRemaining: grams,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** The build volume of each active printer, for the fit check. */
export async function printerVolumes(): Promise<BuildVolume[]> {
  const snap = await db().collection("printers").get();
  const n = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);
  return snap.docs
    .map((d) => d.data())
    .filter((p) => p.active !== false)
    .map((p) => ({ x: n(p.buildXMm), y: n(p.buildYMm), z: n(p.buildZMm) }));
}

// ---------------------------------------------------------------------------
// Files: the browser uploads straight to the bucket with a short-lived signed
// URL, so large files never pass through a Vercel function. The server picks the
// path; the browser cannot choose where a file lands or read anyone else's.

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const PHOTO_MAX_MB = 10;

export interface UploadGrant {
  requestId: string;
  url: string;
  headers: Record<string, string>;
  token: string;
}

export function newRequestId() {
  return requests().doc().id;
}

export async function grantUpload(opts: {
  memberId: string;
  requestId: string;
  kind: "model" | "photo";
  name: string;
  size: number;
  contentType: string;
  maxUploadMb: number;
}): Promise<UploadGrant> {
  const { memberId, requestId, kind, name, size } = opts;
  let ext: string | null;
  let contentType: string;
  let maxMb: number;
  if (kind === "model") {
    ext = fileFormat(name);
    if (!ext) throw new Error("Please choose an STL, 3MF or OBJ file.");
    contentType = "application/octet-stream";
    maxMb = opts.maxUploadMb;
  } else {
    ext = PHOTO_TYPES[opts.contentType] ?? null;
    if (!ext) throw new Error("Please choose a JPEG, PNG or WebP photo.");
    contentType = opts.contentType;
    maxMb = PHOTO_MAX_MB;
  }
  const max = Math.round(maxMb * 1024 * 1024);
  if (!Number.isFinite(size) || size <= 0) throw new Error("That file is empty.");
  if (size > max) throw new Error(`That file is larger than ${maxMb} MB.`);

  const path = `printFiles/${requestId}/${kind}-${randomBytes(6).toString("hex")}.${ext}`;
  const lengthRange = `0,${max}`;
  let url: string;
  try {
    [url] = await bucket()
      .file(path)
      .getSignedUrl({
        version: "v4",
        action: "write",
        expires: Date.now() + 15 * 60 * 1000,
        contentType,
        extensionHeaders: { "x-goog-content-length-range": lengthRange },
      });
  } catch (err) {
    console.error("Signed upload URL failed", err);
    throw new Error("File uploads are not set up yet. Please try again later.");
  }
  const token = makeToken({ rid: requestId, mid: memberId, path, kind, name: name.slice(0, 200), format: ext }, 60 * 60);
  return { requestId, url, headers: { "Content-Type": contentType, "x-goog-content-length-range": lengthRange }, token };
}

/**
 * Checks an upload token from the form against the member and request, and
 * that the file really is in the bucket. Returns the file record to store.
 */
export async function claimUpload(token: string, memberId: string, requestId: string, kind: "model" | "photo"): Promise<StoredFile> {
  const t = readToken<{ rid: string; mid: string; path: string; kind: string; name: string; format: string }>(token);
  if (!t || t.mid !== memberId || t.rid !== requestId || t.kind !== kind) {
    throw new Error("The upload has expired. Please choose the file again.");
  }
  try {
    const [meta] = await bucket().file(t.path).getMetadata();
    return { path: t.path, name: t.name, size: Number(meta.size ?? 0), format: t.format };
  } catch {
    throw new Error("The file did not finish uploading. Please choose it again.");
  }
}

/** A link to read a stored file for a few minutes (for the 3D preview and downloads). */
export async function readUrl(file: StoredFile | null, minutes = 15): Promise<string | null> {
  if (!file) return null;
  try {
    const [url] = await bucket().file(file.path).getSignedUrl({ version: "v4", action: "read", expires: Date.now() + minutes * 60 * 1000 });
    return url;
  } catch {
    return null;
  }
}

export async function deleteRequestFiles(requestId: string, keep: string[] = []) {
  try {
    const [files] = await bucket().getFiles({ prefix: `printFiles/${requestId}/` });
    await Promise.all(files.filter((f) => !keep.includes(f.name)).map((f) => f.delete({ ignoreNotFound: true })));
  } catch (err) {
    console.error("Could not delete request files", requestId, err);
  }
}

// ---------------------------------------------------------------------------
// Status changes: server only, each logged with who and when.

export function setStatus(
  tx: Transaction,
  id: string,
  from: RequestStatus | null,
  to: RequestStatus,
  actor: Actor,
  extra: Record<string, unknown> = {},
  note?: string,
) {
  const ref = requests().doc(id);
  tx.set(ref, { ...extra, status: to, statusAt: FieldValue.serverTimestamp(), statusBy: actor.uid, statusByName: actor.name, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  if (from !== to) {
    tx.create(ref.collection("history").doc(), { from, to, by: actor.uid, byName: actor.name, note: note ?? null, at: FieldValue.serverTimestamp() });
  }
}

export function addMessage(tx: Transaction, id: string, m: { by: string; byName: string; side: "member" | "committee"; text: string; decision?: DecisionKind | null }) {
  tx.create(requests().doc(id).collection("messages").doc(), { ...m, decision: m.decision ?? null, at: FieldValue.serverTimestamp() });
}

// ---------------------------------------------------------------------------
// Emails. Members are told about decisions and questions; the committee is
// told when a request is waiting. Emails carry the project title, a link and
// nothing else personal.

async function committeeEmails(excludeMemberId?: string): Promise<string[]> {
  const snap = await db().collection("members").where("roles", "array-contains", "committee").get();
  let docs = snap.docs;
  if (docs.length === 0) docs = (await db().collection("members").where("roles", "array-contains", "admin").get()).docs;
  return [...new Set(docs.filter((d) => d.id !== excludeMemberId && !d.data().deleted).map((d) => String(d.data().email ?? "")).filter(Boolean))];
}

async function memberEmail(memberId: string): Promise<{ email: string; name: string } | null> {
  const snap = await db().collection("members").doc(memberId).get();
  const d = snap.data();
  if (!d || d.deleted || !d.email) return null;
  return { email: d.email, name: (d.name ?? "").split(" ")[0] || "there" };
}

async function safeSend(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (err) {
    // An email failure never undoes the decision; the member sees it on the site.
    console.error("Request email failed", err);
  }
}

export async function emailCommitteeWaiting(r: { id: string; title: string; purpose: string; member: string }, resubmitted: boolean, s: Settings) {
  const to = await committeeEmails(r.member);
  if (!to.length) return;
  await safeSend(() =>
    sendMail({
      to,
      subject: `${resubmitted ? "Updated request" : "New request"} waiting: ${r.title}`,
      paragraphs: [
        `${resubmitted ? "A member has updated a request after changes were asked for." : "A new print request is waiting for the committee."}`,
        `${r.title} (${purposeLabel(r.purpose)})`,
        `${siteUrl()}/review/${r.id}`,
        `${s.siteName}`,
      ],
    }),
  );
}

export async function emailMemberDecision(r: { id: string; title: string; member: string }, to: RequestStatus, message: string, s: Settings) {
  const m = await memberEmail(r.member);
  if (!m) return;
  const lines: Record<string, { subject: string; body: string }> = {
    approved: {
      subject: `Approved: ${r.title}`,
      body: "Your print request is approved. Check in at Wednesday's workshop or Thursday's open make time and it joins the queue. The operator slices it there, tells you the real cost, and you pay before it prints.",
    },
    changes: { subject: `A question about ${r.title}`, body: "The committee would like to talk through a change to your request." },
    declined: {
      subject: `About your request: ${r.title}`,
      body: "The committee has decided not to print this one. Here is why, and what we suggest instead.",
    },
    message: { subject: `New message about ${r.title}`, body: "The committee has written to you about your request." },
  };
  const key = (["approved", "changes", "declined"] as string[]).includes(to) ? to : "message";
  await safeSend(() =>
    sendMail({
      to: m.email,
      subject: lines[key].subject,
      paragraphs: [`Hello ${m.name},`, lines[key].body, ...(message ? [`"${message}"`] : []), `${siteUrl()}/requests/${r.id}`, `${s.siteName}`],
    }),
  );
}

export async function emailCommitteeReply(r: { id: string; title: string; member: string }, s: Settings) {
  const to = await committeeEmails(r.member);
  if (!to.length) return;
  await safeSend(() =>
    sendMail({
      to,
      subject: `Member replied: ${r.title}`,
      paragraphs: ["A member has replied about their print request.", `${siteUrl()}/review/${r.id}`, `${s.siteName}`],
    }),
  );
}

export { statusInfo };
