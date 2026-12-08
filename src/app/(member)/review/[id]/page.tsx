import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/session";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { getRequest, readUrl, requestMessages, roundDecisions } from "@/lib/requests";
import { OPEN_FOR_REVIEW, fileFormat, formatHours } from "@/lib/requestRules";
import { ModelViewer } from "@/components/requests/ModelViewer";
import { StatusPill } from "@/components/requests/StatusPill";
import { RequestFacts } from "@/components/requests/RequestFacts";
import { Thread } from "@/components/requests/Thread";
import { MessageForm } from "@/components/requests/Conversation";
import { decide, postCommitteeMessage } from "../actions";
import { DecisionForm } from "../DecisionForm";

export const metadata = { title: "Review a request" };

const DECISION = { approve: "approved", changes: "asked for changes", decline: "declined" } as const;

export default async function ReviewPage({ params }: PageProps<"/review/[id]">) {
  const { member } = await requireRole("committee");
  const { id } = await params;
  const r = await getRequest(id);
  if (!r) notFound();

  const [s, messages, fileUrl, photoUrl, decisions, program] = await Promise.all([
    getSettings(),
    requestMessages(id),
    readUrl(r.file),
    readUrl(r.repair?.photo ?? null),
    roundDecisions(id, r.round),
    r.programId ? db().collection("programs").doc(r.programId).get() : null,
  ]);
  const format = r.file ? fileFormat(r.file.name) : null;
  const own = r.member === member.id;
  const open = OPEN_FOR_REVIEW.includes(r.status);
  const needed = Number(s.approvalsPerRequest ?? 1);

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <div className="small"><Link href="/review">Requests to talk through</Link></div>
        <div className="row" style={{ gap: 12 }}>
          <h1>{r.title}</h1>
          <StatusPill status={r.status} />
        </div>
        <p className="lead">
          From {r.memberName}. Review is a conversation about responsibility, not a rejection. We want to extend the life of
          objects and avoid printing more plastic than needed.
        </p>
      </div>
      {own ? <div className="notice small">This is your own request. Someone else in the review group decides on it.</div> : null}

      <div className="grid">
        <div className="main stack" style={{ gap: 24 }}>
          {fileUrl && format ? <ModelViewer url={fileUrl} format={format} /> : <div className="notice small">The file is not available.</div>}
          <div className="row small">
            {fileUrl ? <a href={fileUrl}>Download {r.file?.name}</a> : null}
            {photoUrl ? <a href={photoUrl} target="_blank" rel="noreferrer">Photo of the broken part</a> : null}
          </div>
          <section className="card">
            <h2>Conversation</h2>
            <Thread messages={messages} viewer="committee" />
            {!own && r.status !== "withdrawn" ? (
              <MessageForm action={postCommitteeMessage.bind(null, id)} label="Message to the member" placeholder="A question, without deciding yet." />
            ) : null}
          </section>
        </div>

        <div className="side stack" style={{ gap: 24 }}>
          <section className="card">
            <h2>Details</h2>
            <RequestFacts r={r} programTitle={program?.data()?.title ?? null} />
          </section>
          <section className="card">
            <h2>Estimate</h2>
            <dl className="facts">
              <dt>Member&apos;s estimate</dt>
              <dd>
                {[r.estimateGrams !== null ? `${r.estimateGrams} g` : null, r.estimateHours !== null ? formatHours(r.estimateHours) : null].filter(Boolean).join(" · ") || "None given"}
              </dd>
              <dt>Operator&apos;s figure</dt>
              <dd>Entered at the session, after slicing</dd>
            </dl>
          </section>
          {open && !own ? (
            <section className="card">
              <h2>Decision</h2>
              <details>
                <summary className="small" style={{ cursor: "pointer" }}>Questions to talk through</summary>
                <ul className="small">
                  <li>Could something already on the shelf do this job?</li>
                  <li>Is there a repair or a reuse that fits better?</li>
                  <li>Would a smaller or thinner version work, and use less plastic?</li>
                  <li>Does the part print without supports?</li>
                </ul>
              </details>
              {decisions.length ? (
                <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  {decisions.map((d) => <li key={d.by}>{d.byName} {DECISION[d.kind]}</li>)}
                </ul>
              ) : null}
              <p className="small muted" style={{ margin: 0 }}>
                {needed} approval{needed === 1 ? "" : "s"} needed. Asking for changes or declining takes effect at once and is shown to the member.
              </p>
              <DecisionForm action={decide.bind(null, id)} repair={r.purpose === "repair" && !r.repairConfirmed} />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
