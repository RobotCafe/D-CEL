import Link from "next/link";
import { AGREEMENTS } from "@/lib/agreements";

export const metadata = { title: "Terms" };

export default function TermsIndex() {
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 10 }}>
        <h1>Terms and agreements</h1>
        <p className="lead">
          Every member agrees to these four texts when they sign up. Each one opens with a summary, and you can open
          only the parts you want to read. If any text changes, we ask again.
        </p>
      </div>
      <ul className="terms-cards">
        {AGREEMENTS.map((a, i) => (
          <li key={a.id}>
            <Link href={`/terms/${a.id}`} className="terms-card">
              <span className="glance-n">{String(i + 1).padStart(2, "0")}</span>
              <strong>{a.title}</strong>
              <span className="small muted">{a.summary}</span>
              <span className="terms-card-foot">
                <span className="tiny muted">Version {a.version}</span>
                <span className="glance-more" aria-hidden="true">Read →</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
