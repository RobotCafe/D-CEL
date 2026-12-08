import { requireMember } from "@/lib/session";
import { requestFormProps } from "@/lib/requestFormProps";
import { RequestForm } from "@/components/requests/RequestForm";

export const metadata = { title: "New request" };

export default async function NewRequestPage() {
  const { member } = await requireMember();
  const props = await requestFormProps(member.id);
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>New request</h1>
        <p className="lead">
          Upload your file. A few members will talk it through with you, usually within a couple of days. You can upload any time.
          Printing starts once you have checked in at a session.
        </p>
      </div>
      <RequestForm {...props} />
    </div>
  );
}
