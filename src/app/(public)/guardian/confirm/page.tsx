import { db } from "@/lib/firebase/admin";
import { readGuardianToken } from "@/lib/guardian";
import { AGREEMENTS } from "@/lib/agreements";
import { ConfirmForm } from "./ConfirmForm";

export const metadata = { title: "Guardian confirmation" };

export default async function GuardianConfirmPage({ searchParams }: PageProps<"/guardian/confirm">) {
  const { token } = await searchParams;
  const t = typeof token === "string" ? readGuardianToken(token) : null;
  const snap = t ? await db().collection("members").doc(t.mid).get() : null;
  const valid = t && snap?.exists && snap.data()?.guardianEmail === t.email;
  const firstName = valid ? String(snap!.data()?.name ?? "the member").split(" ")[0] : "";

  return (
    <div className="wrap page">
      <div className="card" style={{ maxWidth: 760 }}>
        <h1 style={{ fontSize: 28 }}>Confirm for a member under 18</h1>
        {!valid ? (
          <div className="error">This link has expired or is no longer current. Ask the member to send a new one from the site.</div>
        ) : (
          <>
            <p style={{ margin: 0 }}>
              <strong>{firstName}</strong> signed up and gave your email address as their parent or guardian. Please read
              each agreement, then confirm.
            </p>
            <ul className="list">
              {AGREEMENTS.filter((a) => a.id in t!.versions).map((a) => (
                <li key={a.id}>
                  <a href={`/terms/${a.id}`} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>{a.title}</a>
                  <div className="small muted">{a.summary} · version {a.version}</div>
                </li>
              ))}
            </ul>
            <ConfirmForm token={token as string} />
          </>
        )}
      </div>
    </div>
  );
}
