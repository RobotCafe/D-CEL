import { notFound } from "next/navigation";
import { db } from "@/lib/firebase/admin";
import { getJob } from "@/lib/jobs";
import { formatHours, purposeLabel } from "@/lib/requestRules";
import { PhotoCapture } from "@/components/PhotoCapture";
import { ActionForm } from "@/components/ActionForm";
import { saveJobPhoto } from "../../../photoActions";
import { skipPhoto } from "../../../actions";

export const metadata = { title: "Photo of the finished print" };

export default async function PhotoPrompt({ params }: PageProps<"/operator/jobs/[id]/photo">) {
  const { id } = await params;
  const job = await getJob(id);
  if (!job || job.status !== "done") notFound();
  const member = (await db().collection("members").doc(job.member).get()).data();
  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <div className="stack" style={{ gap: 6 }}>
        <div className="eyebrow">Job marked done</div>
        <h1>{job.title}</h1>
        <p className="lead">Take a photo of the finished object, not people. Every photo is saved with its statistics.</p>
      </div>
      {member?.photoOptOut ? (
        <div className="notice solid"><strong>Heads up:</strong> this member has asked not to be photographed. Photograph the object only.</div>
      ) : null}
      {job.photoId ? <div className="success small">A photo is already saved for this job. Adding another replaces the link.</div> : null}
      <section className="card">
        <dl className="facts">
          <dt>Plastic</dt><dd>{job.actualGrams ?? job.grams} g</dd>
          <dt>Print time</dt><dd>{formatHours(job.actualHours ?? job.hours)}</dd>
          <dt>Electricity</dt><dd>{job.kWh !== null ? `${job.kWh} kWh (estimate)` : "Not measured yet"}</dd>
          <dt>Purpose</dt><dd>{purposeLabel(job.purpose)}</dd>
          <dt>Printer</dt><dd>{job.printerName ?? ""}</dd>
        </dl>
        <PhotoCapture action={saveJobPhoto.bind(null, id)} submit="Save photo">
          <label className="field">Caption (optional)<input type="text" name="caption" maxLength={300} placeholder="What it is for, what it replaced…" /></label>
        </PhotoCapture>
      </section>
      <ActionForm action={skipPhoto.bind(null, id)} submit="Skip for now, ask me later" button="btn-quiet" />
    </div>
  );
}
