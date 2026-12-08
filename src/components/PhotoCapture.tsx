"use client";
import { useActionState, useState, type ReactNode } from "react";
import { ActionMessage } from "./ActionMessage";
import type { ActionState } from "@/lib/adminActions";

/** Resizes a photo in the browser to a JPEG no wider or taller than `max`. Drops camera and location data. */
async function resize(file: File, max: number): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the photo."))), "image/jpeg", 0.85));
}

/**
 * Takes or chooses a photo of a printed object, uploads the resized copies,
 * then saves it with the form's other fields through `action`.
 */
export function PhotoCapture({ action, submit, children }: { action: (s: ActionState, f: FormData) => Promise<ActionState>; submit: string; children?: ReactNode }) {
  const [state, run, pending] = useActionState(action, {});
  const [token, setToken] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    setToken("");
    setStatus("Preparing the photo…");
    try {
      const [large, small] = await Promise.all([resize(file, 1600), resize(file, 600)]);
      setPreview(URL.createObjectURL(small));
      setStatus("Uploading…");
      const res = await fetch("/api/photo-uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const grant = await res.json();
      if (!res.ok) throw new Error(grant.error ?? "The upload could not start.");
      for (const [size, blob] of [["1600", large], ["600", small]] as const) {
        const put = await fetch(grant.urls[size], { method: "PUT", headers: grant.headers, body: blob });
        if (!put.ok) throw new Error("The upload did not finish. Please try again.");
      }
      setToken(grant.token);
      setStatus("Photo ready to save.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "The photo could not be uploaded.");
    }
  }

  return (
    <form action={run} className="stack">
      <input type="hidden" name="photoToken" value={token} />
      <label className="btn-outline" style={{ alignSelf: "flex-start" }}>
        Take or choose a photo
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview blob, not a page image */}
      {preview ? <img src={preview} alt="Preview of the photo" style={{ maxWidth: 320, borderRadius: 8 }} /> : null}
      {status ? <span className="small muted">{status}</span> : null}
      {children}
      <div><button className="btn" disabled={pending || !token}>{pending ? "Saving…" : submit}</button></div>
      <ActionMessage state={state} />
    </form>
  );
}
