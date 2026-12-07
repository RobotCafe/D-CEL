import Link from "next/link";
import { getSettingsSafe } from "@/lib/settings/safe";
import { contactDicesMarkdown } from "@/lib/content";
import { InlineMd } from "@/components/Markdownish";

// Phase 1 front page: the site copy from the brief. The calendar preview and the
// impact figures arrive in later phases (sessions in Phase 3, summary in Phase 5).
export default async function Home() {
  const s = await getSettingsSafe();
  return (
    <div className="wrap page">
      <section className="stack" style={{ gap: 18, padding: "24px 0 8px" }}>
        <h1 style={{ fontSize: 48, maxWidth: 760 }}>Make, repair and learn together.</h1>
        <p className="lead">
          A place on Denman to make, repair and learn together. No experts, no judgment, and everyone has a piece of the
          puzzle. Come to Wednesday&apos;s workshop or Thursday&apos;s open make time, bring something broken, and leave
          with it working. Every print here is meant to keep something useful out of the trash.
        </p>
        <div className="row">
          <Link href="/sign-in" className="btn">Become a member</Link>
          <Link href="/terms/terms" className="btn-outline">How it works</Link>
        </div>
      </section>

      <section className="grid">
        <div className="card main">
          <h2>Coming up</h2>
          <p className="muted" style={{ margin: 0 }}>
            Wednesday is a scheduled three-hour workshop. Thursday is three hours of open make time. Both are for members.
            The calendar with sign-ups opens here soon.
          </p>
        </div>
        <div className="card side">
          <h2>What we have made, and what it cost</h2>
          <p className="muted" style={{ margin: 0 }}>
            We will show the real numbers here, failed prints included, once printing starts.
          </p>
        </div>
      </section>

      <section className="card">
        <h2>You do not need your own computer or any experience.</h2>
        <p style={{ margin: 0 }}>
          We pair up, share jobs and learn from what goes wrong. If cost is a problem, DICES bursaries are available for
          people in need: <InlineMd md={contactDicesMarkdown(s, "contact DICES")} />.
        </p>
      </section>
    </div>
  );
}
