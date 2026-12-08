"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asStaff, type ActionState } from "@/lib/adminActions";
import { getJob } from "@/lib/jobs";
import { localDate } from "@/lib/queueRules";
import { claimPhoto, deletePhotoFiles } from "@/lib/photos";
import { isPurpose } from "@/lib/requestRules";

function refresh() {
  revalidatePath("/gallery");
  revalidatePath("/admin/gallery");
  revalidatePath("/operator");
}

/** Saves the photo of a finished job with its statistics, so every picture carries its numbers. */
export async function saveJobPhoto(jobId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor, s) => {
    const job = await getJob(jobId);
    if (!job || job.status !== "done") throw new Error("Job not found.");
    const { id, paths } = await claimPhoto(String(form.get("photoToken") ?? ""), s.member.id);
    const caption = String(form.get("caption") ?? "").trim().slice(0, 300);
    await db().runTransaction(async (tx) => {
      tx.create(db().collection("photos").doc(id), {
        job: jobId,
        request: job.request,
        title: job.title,
        caption,
        paths,
        visible: true,
        featured: false,
        order: Date.now(),
        stats: {
          grams: job.actualGrams ?? job.grams,
          hours: job.actualHours ?? job.hours,
          kWh: job.kWh,
          kWhEstimated: job.kWhEstimated,
          purpose: job.purpose,
          printer: job.printerName,
          date: job.doneAt ? localDate(job.doneAt) : localDate(new Date()),
        },
        takenBy: actor.uid,
        takenByName: actor.name,
        at: FieldValue.serverTimestamp(),
      });
      tx.update(db().collection("jobs").doc(jobId), { photoId: id, photoSkipped: false });
    });
    refresh();
    return "Photo saved with its statistics.";
  });
}

/** An admin adds a photo by hand (for example, an older print). */
export async function addPhotoByHand(_: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["admin"], async (actor, s) => {
    const { id, paths } = await claimPhoto(String(form.get("photoToken") ?? ""), s.member.id);
    const title = String(form.get("title") ?? "").trim().slice(0, 120);
    if (!title) throw new Error("Give the project title.");
    const n = (k: string) => {
      const v = String(form.get(k) ?? "").trim();
      return v && Number.isFinite(Number(v)) ? Number(v) : null;
    };
    const purpose = String(form.get("purpose") ?? "");
    await db().collection("photos").doc(id).set({
      job: null,
      title,
      caption: String(form.get("caption") ?? "").trim().slice(0, 300),
      paths,
      visible: true,
      featured: false,
      order: Date.now(),
      stats: { grams: n("grams"), hours: n("hours"), kWh: n("kWh"), kWhEstimated: true, purpose: isPurpose(purpose) ? purpose : null, printer: null, date: localDate(new Date()) },
      takenBy: actor.uid,
      takenByName: actor.name,
      at: FieldValue.serverTimestamp(),
    });
    refresh();
    return "Photo added.";
  });
}

export async function updatePhoto(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["admin"], async (actor) => {
    const op = String(form.get("op") ?? "save");
    const ref = db().collection("photos").doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Photo not found.");
    if (op === "delete") {
      await deletePhotoFiles(id);
      await ref.delete();
      const job = snap.data()?.job;
      if (job) await db().collection("jobs").doc(job).update({ photoId: null, photoDeleted: true }).catch(() => undefined);
      refresh();
      return "Deleted.";
    }
    if (op === "up" || op === "down") {
      // Swap order with the neighbour in the gallery's sort order.
      const all = (await db().collection("photos").get()).docs
        .map((d) => ({ id: d.id, order: Number(d.data().order ?? 0), featured: !!d.data().featured }))
        .sort((a, b) => Number(b.featured) - Number(a.featured) || b.order - a.order);
      const i = all.findIndex((p) => p.id === id);
      const j = op === "up" ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= all.length) return "Already at the end.";
      await Promise.all([ref.update({ order: all[j].order }), db().collection("photos").doc(all[j].id).update({ order: all[i].order })]);
      refresh();
      return "Moved.";
    }
    await ref.update({
      caption: String(form.get("caption") ?? "").trim().slice(0, 300),
      title: String(form.get("title") ?? "").trim().slice(0, 120) || snap.data()?.title,
      visible: form.get("visible") === "on",
      featured: form.get("featured") === "on",
      updatedBy: actor.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    refresh();
    return "Saved.";
  });
}
