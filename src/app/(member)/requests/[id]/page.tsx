import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/session";
import { db } from "@/lib/firebase/admin";
import { getRequest, readUrl, requestMessages } from "@/lib/requests";
import { getSettings } from "@/lib/settings/store";
import { contactDicesMarkdown } from "@/lib/content";
import { PayQr } from "@/components/PayQr";
import { InlineMd } from "@/components/Markdownish";
import { formatMoney } from "@/lib/requestRules";
import { sessionDateLabel } from "@/lib/sessions";
import { fileFormat } from "@/lib/requestRules";
import { requestFormProps } from "@/lib/requestFormProps";
import { RequestForm } from "@/components/requests/RequestForm";
import { ModelViewer } from "@/components/requests/ModelViewer";
import { StatusPill } from "@/components/requests/StatusPill";
import { RequestFacts } from "@/components/requests/RequestFacts";
import { Thread } from "@/components/requests/Thread";
import { ConfirmButton, MessageForm } from "@/components/requests/Conversation";
import { postMemberMessage, withdrawRequest } from "../actions";

export const metadata = { title: "Request" };

const EXPLAIN: Record<string, string> = {
  submitted: "Sent. The committee will look at it, usually within a couple of days. You will get an email when they reply.",
  review: "The committee is talking it through. You will get an email when they reply.",
  changes: "The committee would like a change. Reply below, or update the request and send it again.",
  declined: "The committee decided not to print this one. Their reason and suggestion are below.",
  approved: "Approved. Check in at Wednesday's workshop or Thursday's open make time and it joins the queue. The operator slices it there, tells you the real cost, and you pay before it prints.",
  sliced: "Sliced and priced. Pay at the session and it joins the queue.",
  queued: "In the queue. Follow it on the queue board.",
  printing: "Printing now.",
  ready: "Ready to collect at a session.",
  collected: "Collected. Thank you!",
  released: "Released after the hold period.",
  withdrawn: "You withdrew this request.",
};

export default async function RequestPage({ params, searchParams }: PageProps<"/requests/[id]">) {
  const { member } = await requireMember();
  const { id } = await params;
  const { sent } = await searchParams;
  const r = await getRequest(id);
  if (!r || r.member !== member.id) notFound();

  const [s, messages, fileUrl, program] = await Promise.all([
    getSettings(),
    requestMessages(id),
    readUrl(r.file),
    r.programId ? db().collection("programs").doc(r.programId).get() : null,
  ]);
  const format = r.file ? fileFormat(r.file.name) : null;
  const payUrl = typeof s.zeffyPrintCostFormUrl === "string" && s.zeffyPrintCostFormUrl ? s.zeffyPrintCostFormUrl : null;
  const editing = r.status === "changes";
  const formProps = editing ? await requestFormProps(member.id) : null;

  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <div className="small"><Link href="/requests">My requests</Link></div>
        <div className="row" style={{ gap: 12 }}>
          <h1>{r.title}</h1>
          <StatusPill status={r.status} />
        </div>
        {EXPLAIN[r.status] ? <p className="lead">{EXPLAIN[r.status]}</p> : null}
      </div>
      {sent ? <div className="success small">Thank you. Your request is with the committee.</div> : null}
      {r.status === "sliced" && r.finalCost !== null ? (
        <div className="notice solid row" style={{ gap: 16, alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6, flex: 1, minWidth: 240 }}>
            <strong>Amount due: {formatMoney(r.finalCost)}</strong>
            <span className="small">
              A contribution toward costs, paid to DICES through Zeffy: tap your card on the operator&apos;s phone at the session, scan the QR code, or pay cash.
              {payUrl ? <> To pay online, <a href={payUrl} target="_blank" rel="noreferrer">open the payment form</a>, enter exactly {formatMoney(r.finalCost)} and use the email you sign in with ({member.email}), so it is matched to this print.</> : null}{" "}
              If cost is a problem, DICES bursaries are available: <InlineMd md={contactDicesMarkdown(s, "contact DICES")} />.
            </span>
          </div>
          {payUrl ? <PayQr url={payUrl} size={150} /> : null}
        </div>
      ) : null}
      {r.status === "ready" && r.holdEnds ? (
        <div className="notice solid small">Please collect it at a session by {sessionDateLabel(r.holdEnds)}. After that, parts are released.</div>
      ) : null}
      {r.reason && (r.status === "changes" || r.status === "declined") ? (
        <div className="notice solid">
          <strong>From the committee:</strong> <span style={{ whiteSpace: "pre-wrap" }}>{r.reason}</span>
        </div>
      ) : null}

      <div className="grid">
        <div className="main stack" style={{ gap: 24 }}>
          {!editing && fileUrl && format ? <ModelViewer url={fileUrl} format={format} /> : null}
          <section className="card">
            <h2>Conversation</h2>
            <Thread messages={messages} viewer="member" />
            {r.status !== "withdrawn" ? (
              <MessageForm action={postMemberMessage.bind(null, id)} label="Write to the committee" placeholder="A question, or an answer to theirs." />
            ) : null}
          </section>
        </div>
        <div className="side stack" style={{ gap: 24 }}>
          <section className="card">
            <h2>Details</h2>
            <RequestFacts r={r} programTitle={program?.data()?.title ?? null} />
          </section>
          {["submitted", "review", "changes", "approved"].includes(r.status) ? (
            <ConfirmButton
              action={withdrawRequest.bind(null, id)}
              label="Withdraw this request"
              confirm="Withdraw this request? The committee will stop looking at it."
            />
          ) : null}
        </div>
      </div>

      {editing && formProps ? (
        <section className="stack" style={{ gap: 16 }}>
          <h2>Update the request</h2>
          <RequestForm
            {...formProps}
            existing={{
              id: r.id,
              title: r.title,
              purpose: r.purpose,
              programId: r.programId,
              note: r.note,
              repairObject: r.repair?.object ?? "",
              repairPart: r.repair?.part ?? "",
              materialId: r.materialId,
              estimateGrams: r.estimateGrams,
              estimateHours: r.estimateHours,
              fileName: r.file?.name ?? "",
              fileUrl,
              format,
              dims: r.dims,
            }}
          />
        </section>
      ) : null}
    </div>
  );
}
