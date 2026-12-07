import { FinishEmailLink } from "@/components/auth/FinishEmailLink";

export const metadata = { title: "Signing in" };

export default function FinishPage() {
  return (
    <div className="wrap page">
      <div className="card" style={{ maxWidth: 440 }}>
        <h1 style={{ fontSize: 28 }}>Signing in</h1>
        <FinishEmailLink />
      </div>
    </div>
  );
}
