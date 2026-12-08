"use client";
import { useActionState, useCallback, useState, type ReactNode } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import {
  PURPOSES,
  costEstimate,
  fileFormat,
  fitsAnyPrinter,
  formatDims,
  formatHours,
  formatMoney,
  type BuildVolume,
  type Dimensions,
  type FileFormat,
  type Rates,
} from "@/lib/requestRules";
import { submitRequest } from "@/app/(member)/requests/actions";
import { ModelViewer } from "./ModelViewer";

export interface MaterialChoice {
  id: string;
  label: string;
  inStock: boolean;
  low: boolean;
  grams: number | null;
}

export interface ExistingRequest {
  id: string;
  title: string;
  purpose: string;
  programId: string | null;
  note: string;
  repairObject: string;
  repairPart: string;
  materialId: string | null;
  estimateGrams: number | null;
  estimateHours: number | null;
  fileName: string;
  fileUrl: string | null;
  format: FileFormat | null;
  dims: Dimensions | null;
}

type Upload = { state: "idle" } | { state: "uploading"; pct: number } | { state: "done"; token: string } | { state: "error"; message: string };

/** Asks the server for a signed URL, then sends the file straight to the bucket. */
async function upload(kind: "model" | "photo", file: File, requestId: string | null, onProgress: (pct: number) => void) {
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, name: file.name, size: file.size, contentType: file.type, requestId }),
  });
  const grant = await res.json().catch(() => ({ error: "The upload could not start." }));
  if (!res.ok) throw new Error(grant.error ?? "The upload could not start.");
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", grant.url);
    for (const [k, v] of Object.entries(grant.headers as Record<string, string>)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("The upload did not finish. Please try again.")));
    xhr.onerror = () => reject(new Error("The upload did not finish. Check your connection and try again."));
    xhr.send(file);
  });
  return { requestId: grant.requestId as string, token: grant.token as string };
}

export function RequestForm({
  existing,
  materials,
  programs,
  volumes,
  rates,
  maxUploadMb,
  prohibited,
  costNote,
  capNote,
}: {
  existing?: ExistingRequest;
  materials: MaterialChoice[];
  programs: { id: string; title: string }[];
  volumes: BuildVolume[];
  rates: Rates;
  maxUploadMb: number;
  prohibited: ReactNode;
  costNote: ReactNode;
  capNote: ReactNode;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(submitRequest.bind(null, existing?.id ?? null), {});
  const [requestId, setRequestId] = useState<string | null>(existing?.id ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<FileFormat | null>(existing?.format ?? null);
  const [dims, setDims] = useState<Dimensions | null>(existing?.dims ?? null);
  const [model, setModel] = useState<Upload>({ state: "idle" });
  const [photo, setPhoto] = useState<Upload>({ state: "idle" });
  const [dragging, setDragging] = useState(false);
  const [purpose, setPurpose] = useState(existing?.purpose ?? "");
  const [grams, setGrams] = useState(existing?.estimateGrams?.toString() ?? "");
  const [hours, setHours] = useState(existing?.estimateHours?.toString() ?? "");

  const onMeasured = useCallback((d: Dimensions | null) => setDims(d), []);

  async function chooseModel(f: File | undefined) {
    if (!f) return;
    const fmt = fileFormat(f.name);
    if (!fmt) return setModel({ state: "error", message: "Please choose an STL, 3MF or OBJ file." });
    if (f.size > maxUploadMb * 1024 * 1024) return setModel({ state: "error", message: `That file is larger than ${maxUploadMb} MB.` });
    setFile(f);
    setFormat(fmt);
    setDims(null);
    setModel({ state: "uploading", pct: 0 });
    try {
      const r = await upload("model", f, requestId, (pct) => setModel({ state: "uploading", pct }));
      setRequestId(r.requestId);
      setModel({ state: "done", token: r.token });
    } catch (err) {
      setModel({ state: "error", message: err instanceof Error ? err.message : "The upload failed." });
    }
  }

  async function choosePhoto(f: File | undefined) {
    if (!f) return;
    if (!requestId) return setPhoto({ state: "error", message: "Please add the model file first." });
    setPhoto({ state: "uploading", pct: 0 });
    try {
      const r = await upload("photo", f, requestId, (pct) => setPhoto({ state: "uploading", pct }));
      setPhoto({ state: "done", token: r.token });
    } catch (err) {
      setPhoto({ state: "error", message: err instanceof Error ? err.message : "The upload failed." });
    }
  }

  const fits = dims ? fitsAnyPrinter(dims, volumes) : null;
  const g = grams === "" ? null : Number(grams);
  const h = hours === "" ? null : Number(hours);
  const estimate = costEstimate(rates, Number.isFinite(g) ? g : null, Number.isFinite(h) ? h : null);
  const hasFile = model.state === "done" || (!!existing && model.state === "idle");
  const busy = model.state === "uploading" || photo.state === "uploading";
  const anyInStock = materials.some((m) => m.inStock);

  return (
    <form action={action} className="grid">
      <input type="hidden" name="requestId" value={requestId ?? ""} />
      <input type="hidden" name="modelToken" value={model.state === "done" ? model.token : ""} />
      <input type="hidden" name="photoToken" value={photo.state === "done" ? photo.token : ""} />
      <input type="hidden" name="dims" value={dims ? JSON.stringify(dims) : ""} />

      <div className="main stack" style={{ gap: 16 }}>
        <div
          className={`dropzone${dragging ? " over" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void chooseModel(e.dataTransfer.files[0]);
          }}
        >
          {format && (file || existing?.fileUrl) ? (
            <ModelViewer file={file} url={file ? null : existing?.fileUrl} format={format} onMeasured={onMeasured} />
          ) : (
            <div className="dropzone-empty">
              <strong>Drop an STL, 3MF or OBJ here, or choose a file.</strong>
              <span className="small muted">Up to {maxUploadMb} MB. New to this? Read the <a href="/design-rules" target="_blank" rel="noreferrer">design rules</a>.</span>
            </div>
          )}
          <label className="btn-outline btn-sm dropzone-pick">
            {file || existing ? "Choose another file" : "Choose a file"}
            <input type="file" accept=".stl,.3mf,.obj" className="sr-only" onChange={(e) => void chooseModel(e.target.files?.[0])} />
          </label>
        </div>
        <div className="stack" style={{ gap: 4 }}>
          <div className="row" style={{ gap: 10 }}>
            <strong>{file?.name ?? existing?.fileName ?? "No file yet"}</strong>
            {model.state === "uploading" ? <span className="pill grey">Uploading {model.pct}%</span> : null}
            {model.state === "done" ? <span className="pill">Uploaded</span> : null}
            {(file || existing) ? <span className="small muted">Choose or drop another file to replace it. Drag the model to turn it.</span> : null}
          </div>
          {dims ? (
            <div className="row small" style={{ gap: 10 }}>
              <span>{formatDims(dims)}</span>
              {fits === true ? <span className="pill">Fits the printer</span> : null}
              {fits === false ? <span className="pill danger">Too big for the printer. Can it be scaled or split?</span> : null}
              {fits === null ? <span className="pill grey">Printer sizes not set yet</span> : null}
            </div>
          ) : null}
          {model.state === "error" ? <div className="error small">{model.message}</div> : null}
          <span className="tiny muted">Sizes assume the file is in millimetres.</span>
        </div>

        <div className="notice small">
          <strong>What we do not print.</strong> {prohibited}
        </div>

        <label className="check light">
          <input type="checkbox" name="layerPreview" defaultChecked={!!existing} />
          <span>
            <strong>Layer preview.</strong> I have looked at the layer preview in the slicer and the part prints without unsupported overhangs.
          </span>
        </label>
      </div>

      <div className="side card">
        <label className="field">
          Project title
          <input type="text" name="title" required maxLength={120} defaultValue={existing?.title} />
          <span className="hint">Shown on the queue board and in the gallery. Never your name.</span>
        </label>

        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
          <legend className="field" style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>What is it for?</legend>
          {PURPOSES.map((p) => (
            <label key={p.key} className="check light">
              <input type="radio" name="purpose" value={p.key} required checked={purpose === p.key} onChange={() => setPurpose(p.key)} /> {p.label}
            </label>
          ))}
        </fieldset>

        {purpose === "workshop" && programs.length ? (
          <label className="field">
            Which program?
            <select name="programId" defaultValue={existing?.programId ?? ""}>
              <option value="">Not sure</option>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
        ) : null}

        {purpose === "repair" ? (
          <div className="stack" style={{ gap: 10 }}>
            <label className="field">
              What is broken?
              <input type="text" name="repairObject" maxLength={300} defaultValue={existing?.repairObject} placeholder="For example, a kitchen drawer" />
            </label>
            <label className="field">
              Which part are you replacing?
              <input type="text" name="repairPart" maxLength={300} defaultValue={existing?.repairPart} placeholder="For example, the bracket under the runner" />
            </label>
            <label className="field">
              A photo of the broken part (optional)
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void choosePhoto(e.target.files?.[0])} />
              <span className="hint">The object only, please, not people.</span>
            </label>
            {photo.state === "uploading" ? <span className="small muted">Uploading {photo.pct}%</span> : null}
            {photo.state === "done" ? <span className="small">Photo added.</span> : null}
            {photo.state === "error" ? <div className="error small">{photo.message}</div> : null}
          </div>
        ) : null}

        <label className="field">
          Material and colour
          {anyInStock ? (
            <select name="materialId" required defaultValue={existing?.materialId ?? ""}>
              <option value="" disabled>Choose…</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id} disabled={!m.inStock && m.id !== existing?.materialId}>
                  {m.label}
                  {!m.inStock ? " (out of stock)" : m.low ? " (running low)" : ""}
                  {m.grams !== null && m.inStock ? ` · ${Math.round(m.grams)} g left` : ""}
                </option>
              ))}
            </select>
          ) : (
            <span className="hint">The material list is being set up. The operator will choose with you at the session.</span>
          )}
        </label>

        <div className="row" style={{ gap: 12, alignItems: "end" }}>
          <label className="field" style={{ flex: "1 1 120px" }}>
            Grams (estimate)
            <input type="number" name="estimateGrams" min={0} step="any" value={grams} onChange={(e) => setGrams(e.target.value)} />
          </label>
          <label className="field" style={{ flex: "1 1 120px" }}>
            Print hours (estimate)
            <input type="number" name="estimateHours" min={0} step="any" value={hours} onChange={(e) => setHours(e.target.value)} />
          </label>
        </div>
        <span className="hint" style={{ marginTop: -8 }}>From the slicer if you have one. Not sure? Leave them blank.{h ? ` (${formatHours(h)})` : ""}</span>

        <label className="field">
          A short note
          <textarea name="note" maxLength={2000} defaultValue={existing?.note} placeholder="Anything the committee should know." />
        </label>

        <label className="check light">
          <input type="checkbox" name="responsibleUse" defaultChecked={!!existing} />
          <span>I understand this is a shared community resource and I will use it responsibly.</span>
        </label>

        <div className="notice small">
          {estimate !== null ? <strong>Estimated cost: about {formatMoney(estimate)}. </strong> : null}
          {costNote}
        </div>
        {capNote}

        <button className="btn" disabled={pending || busy || !hasFile}>
          {pending ? "Sending…" : existing ? "Send the updated request" : "Send for a conversation"}
        </button>
        {!hasFile && model.state !== "uploading" ? <span className="hint">Add your file first.</span> : null}
        <ActionMessage state={state} />
      </div>
    </form>
  );
}
