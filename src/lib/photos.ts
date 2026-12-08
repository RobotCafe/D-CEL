import "server-only";
import { randomBytes } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { bucket, db } from "@/lib/firebase/admin";
import { makeToken, readToken } from "@/lib/tokens";

// Photos of printed objects (never people). The browser resizes each photo to
// two sizes and re-encodes it (dropping camera and location data), then uploads
// straight to photos/resized/ in the US bucket, which is publicly readable.
// Originals are never stored.

export const PHOTO_SIZES = [1600, 600] as const;

export interface Photo {
  id: string;
  job: string | null;
  title: string;
  caption: string;
  large: string;
  small: string;
  visible: boolean;
  featured: boolean;
  order: number;
  stats: { grams: number | null; hours: number | null; kWh: number | null; kWhEstimated: boolean; purpose: string | null; printer: string | null; date: string | null };
  at: Date | null;
}

export function publicUrl(path: string) {
  return `https://firebasestorage.googleapis.com/v0/b/${bucket().name}/o/${encodeURIComponent(path)}?alt=media`;
}

export function photoFromDoc(id: string, d: FirebaseFirestore.DocumentData): Photo {
  return {
    id,
    job: d.job ?? null,
    title: d.title ?? "",
    caption: d.caption ?? "",
    large: publicUrl(d.paths?.large ?? ""),
    small: publicUrl(d.paths?.small ?? ""),
    visible: d.visible !== false,
    featured: !!d.featured,
    order: Number(d.order ?? 0),
    stats: d.stats ?? { grams: null, hours: null, kWh: null, kWhEstimated: true, purpose: null, printer: null, date: null },
    at: d.at instanceof Timestamp ? d.at.toDate() : null,
  };
}

/** Gallery order: featured first, then the admin's order (newest first by default). */
export async function listPhotos(visibleOnly: boolean): Promise<Photo[]> {
  const snap = await db().collection("photos").limit(500).get();
  return snap.docs
    .map((d) => photoFromDoc(d.id, d.data()))
    .filter((p) => !visibleOnly || p.visible)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.order - a.order);
}

export async function grantPhotoUpload(uploader: string) {
  const id = db().collection("photos").doc().id;
  const max = 5 * 1024 * 1024;
  const urls: Record<string, string> = {};
  for (const size of PHOTO_SIZES) {
    const path = `photos/resized/${id}-${size}.jpg`;
    try {
      [urls[size]] = await bucket().file(path).getSignedUrl({
        version: "v4",
        action: "write",
        expires: Date.now() + 15 * 60 * 1000,
        contentType: "image/jpeg",
        extensionHeaders: { "x-goog-content-length-range": `0,${max}` },
      });
    } catch (err) {
      console.error("Photo upload URL failed", err);
      throw new Error("Photo uploads are not set up yet.");
    }
  }
  const token = makeToken({ pid: id, by: uploader, n: randomBytes(4).toString("hex") }, 60 * 60);
  return { id, urls, token, headers: { "Content-Type": "image/jpeg", "x-goog-content-length-range": `0,${max}` } };
}

/** Checks the upload token and that both sizes arrived; returns the stored paths. */
export async function claimPhoto(token: string, uploader: string) {
  const t = readToken<{ pid: string; by: string }>(token);
  if (!t || t.by !== uploader) throw new Error("The photo upload expired. Please take it again.");
  const paths = { large: `photos/resized/${t.pid}-1600.jpg`, small: `photos/resized/${t.pid}-600.jpg` };
  try {
    await Promise.all([bucket().file(paths.large).getMetadata(), bucket().file(paths.small).getMetadata()]);
  } catch {
    throw new Error("The photo did not finish uploading. Please try again.");
  }
  return { id: t.pid, paths };
}

export async function deletePhotoFiles(id: string) {
  await Promise.all(PHOTO_SIZES.map((s) => bucket().file(`photos/resized/${id}-${s}.jpg`).delete({ ignoreNotFound: true }).catch(() => undefined)));
}

export const serverTimestamp = () => FieldValue.serverTimestamp();
