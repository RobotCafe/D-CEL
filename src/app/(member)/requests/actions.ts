"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { AccessError, actorOf, assertMember } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import type { ActionState } from "@/lib/adminActions";
import { costEstimate, fitsBuildVolume, isPurpose, type Dimensions, type RequestStatus } from "@/lib/requestRules";
import {
  addMessage,
  claimUpload,
  deleteRequestFiles,
  emailCommitteeReply,
  emailCommitteeWaiting,
  getRequest,
  materialOptions,
  setStatus,
  type StoredFile,
} from "@/lib/requests";

function text(form: FormData, key: string, max: number, label: string, required = false): string {
  const v = String(form.get(key) ?? "").trim();
  if (required && !v) throw new Error(`${label} is needed.`);
  if (v.length > max) throw new Error(`${label} is too long (${max} characters at most).`);
  return v;
}

function num(form: FormData, key: string, max: number, label: string): number | null {
  const v = String(form.get(key) ?? "").trim();
  if (!v) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new Error(`${label} must be a number between 0 and ${max}.`);
  return Math.round(n * 100) / 100;
}

function dims(form: FormData): Dimensions | null {
  try {
    const d = JSON.parse(String(form.get("dims") ?? "null"));
    if (!d) return null;
    const out = { x: Number(d.x), y: Number(d.y), z: Number(d.z) };
    return [out.x, out.y, out.z].every((n) => Number.isFinite(n) && n > 0 && n < 100000)
      ? { x: Math.round(out.x * 10) / 10, y: Math.round(out.y * 10) / 10, z: Math.round(out.z * 10) / 10 }
      : null;
  } catch {
    return null;
  }
}

function failure(err: unknown): ActionState {
  if (err instanceof AccessError) return { error: err.message };
  if (err instanceof Error && err.message && !("digest" in err)) return { error: err.message };
  throw err;
}

/**
 * Sends a new request, or an updated one after the committee asked for changes.
 * The responsible-use tick is recorded but never blocks, as the brief asks.
 */
export async function submitRequest(existingId: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  let id: string;
  try {
    const session = await assertMember();
    const { member } = session;
    const actor = actorOf(session);
    const s = await getSettings();

    id = String(form.get("requestId") ?? "");
    if (!/^[A-Za-z0-9]{10,40}$/.test(id)) throw new Error("Please choose a file first.");
    const existing = existingId ? await getRequest(existingId) : null;
    if (existingId) {
      if (!existing || existing.member !== member.id || existingId !== id) throw new Error("Request not found.");
      if (existing.status !== "changes") throw new Error("This request can only be changed when the committee has asked for changes.");
    }

    const title = text(form, "title", 120, "Project title", true);
    const purpose = String(form.get("purpose") ?? "");
    if (!isPurpose(purpose)) throw new Error("Please choose what it is for.");
    const programId = purpose === "workshop" ? String(form.get("programId") ?? "") || null : null;
    const note = text(form, "note", 2000, "The note");
    const repairObject = text(form, "repairObject", 300, "What is broken");
    const repairPart = text(form, "repairPart", 300, "The part");

    const materials = await materialOptions();
    const materialId = String(form.get("materialId") ?? "");
    const material = materials.find((m) => m.id === materialId);
    if (materials.some((m) => m.inStock)) {
      if (!material) throw new Error("Please choose a material.");
      if (!material.inStock && material.id !== existing?.materialId) throw new Error("That material is out of stock. Please choose another.");
    }

    const estimateGrams = num(form, "estimateGrams", 5000, "Grams");
    const estimateHours = num(form, "estimateHours", 500, "Hours");
    const d = dims(form);
    const volume = {
      x: typeof s.buildVolumeXMm === "number" ? s.buildVolumeXMm : null,
      y: typeof s.buildVolumeYMm === "number" ? s.buildVolumeYMm : null,
      z: typeof s.buildVolumeZMm === "number" ? s.buildVolumeZMm : null,
    };

    const modelToken = String(form.get("modelToken") ?? "");
    let file: StoredFile | null = existing?.file ?? null;
    let dimsToStore = existing && !modelToken ? existing.dims : d;
    if (modelToken) {
      file = await claimUpload(modelToken, member.id, id, "model");
      dimsToStore = d;
    }
    if (!file) throw new Error("Please choose a file first.");
    const photoToken = String(form.get("photoToken") ?? "");
    let photo = existing?.repair?.photo ?? null;
    if (photoToken) photo = await claimUpload(photoToken, member.id, id, "photo");

    const values = {
      title,
      purpose,
      programId,
      note,
      repair: purpose === "repair" ? { object: repairObject, part: repairPart, photo } : null,
      file,
      dims: dimsToStore,
      fits: dimsToStore ? fitsBuildVolume(dimsToStore, volume) : null,
      materialId: material?.id ?? null,
      materialLabel: material?.label ?? "",
      estimateGrams,
      estimateHours,
      costEstimate: costEstimate(
        {
          ratePerGram: typeof s.ratePerGram === "number" ? s.ratePerGram : null,
          ratePerHour: typeof s.ratePerHour === "number" ? s.ratePerHour : null,
          recoveryLineAmount: typeof s.recoveryLineAmount === "number" ? s.recoveryLineAmount : null,
        },
        estimateGrams,
        estimateHours,
      ),
      responsibleUse: form.get("responsibleUse") === "on",
      layerPreview: form.get("layerPreview") === "on",
    };

    const ref = db().collection("requests").doc(id);
    if (!existing) {
      await db().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists) throw new Error("This request was already sent.");
        tx.create(ref, {
          ...values,
          member: member.id,
          memberName: member.name ?? member.email,
          round: 1,
          reason: null,
          createdAt: FieldValue.serverTimestamp(),
        });
        setStatus(tx, id, null, "submitted", actor);
      });
      await emailCommitteeWaiting({ id, title, purpose, member: member.id }, false, s);
    } else {
      await db().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (snap.data()?.status !== "changes") throw new Error("This request has moved on. Please reload the page.");
        setStatus(tx, id, "changes", "review", actor, { ...values, round: FieldValue.increment(1), reason: null });
        addMessage(tx, id, { by: member.id, byName: actor.name, side: "member", text: "I have updated the request." });
      });
      const keep = [file.path, ...(photo ? [photo.path] : [])];
      await deleteRequestFiles(id, keep);
      await emailCommitteeWaiting({ id, title, purpose, member: member.id }, true, s);
    }
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/requests");
  redirect(`/requests/${id}?sent=1`);
}

/** A member's reply in the conversation about their request. */
export async function postMemberMessage(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await assertMember();
    const r = await getRequest(id);
    if (!r || r.member !== session.member.id) throw new Error("Request not found.");
    const message = text(form, "message", 2000, "The message", true);
    const actor = actorOf(session);
    await db().runTransaction(async (tx) => {
      addMessage(tx, id, { by: session.member.id, byName: actor.name, side: "member", text: message });
      tx.update(db().collection("requests").doc(id), { updatedAt: FieldValue.serverTimestamp() });
    });
    await emailCommitteeReply(r, await getSettings());
    revalidatePath(`/requests/${id}`);
    return { ok: "Sent." };
  } catch (err) {
    return failure(err);
  }
}

const WITHDRAWABLE: RequestStatus[] = ["submitted", "review", "changes", "approved"];

/** A member takes back a request that has not been sliced yet. */
export async function withdrawRequest(id: string): Promise<ActionState> {
  try {
    const session = await assertMember();
    const r = await getRequest(id);
    if (!r || r.member !== session.member.id) throw new Error("Request not found.");
    if (!WITHDRAWABLE.includes(r.status)) throw new Error("This request can no longer be withdrawn here. Talk to the operator.");
    await db().runTransaction(async (tx) => {
      const snap = await tx.get(db().collection("requests").doc(id));
      if (snap.data()?.status !== r.status) throw new Error("This request has moved on. Please reload the page.");
      setStatus(tx, id, r.status, "withdrawn", actorOf(session));
    });
    revalidatePath(`/requests/${id}`);
    revalidatePath("/requests");
    return { ok: "Withdrawn." };
  } catch (err) {
    return failure(err);
  }
}
