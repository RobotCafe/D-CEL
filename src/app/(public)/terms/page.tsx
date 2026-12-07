import Link from "next/link";
import { AGREEMENTS } from "@/lib/agreements";

export const metadata = { title: "Terms" };

export default function TermsIndex() {
  return (
    <div className="wrap page">
      <h1>Terms and agreements</h1>
      <p className="lead">Every member agrees to these four texts when they sign up. If any text changes, we ask again.</p>
      <ul className="card list">
        {AGREEMENTS.map((a) => (
          <li key={a.id}>
            <Link href={`/terms/${a.id}`} style={{ fontWeight: 600 }}>{a.title}</Link>
            <div className="small muted">{a.summary} · version {a.version}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
