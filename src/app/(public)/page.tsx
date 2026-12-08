import Link from "next/link";
import { getSettingsSafe } from "@/lib/settings/safe";
import { contactDicesMarkdown } from "@/lib/content";
import { InlineMd } from "@/components/Markdownish";
import { ImpactFigures } from "@/components/ImpactFigures";
import { readSummary } from "@/lib/summary";
import { sessionDateLabel, sessionTimes, sessionTitle, upcomingSessions } from "@/lib/sessions";

// Front page: the site copy from the brief, the next sessions and the impact
// figures (from summary/public only).
export default async function Home() {
  const [s, sessions, summary] = await Promise.all([getSettingsSafe(), upcomingSessions().catch(() => []), readSummary().catch(() => null)]);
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
          <Link href="/starter-pack" className="btn-outline">How to start</Link>
        </div>
      </section>

      <section className="grid">
        <div className="card main">
          <h2>Coming up</h2>
          {sessions.length ? (
            <ul className="list">
              {sessions.slice(0, 4).map((x) => (
                <li key={x.id}><strong>{sessionDateLabel(x.date, { weekday: "long", day: "numeric", month: "long" })}</strong> · {sessionTitle(x)} · {sessionTimes(x)}</li>
              ))}
            </ul>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Wednesday is a scheduled three-hour workshop. Thursday is three hours of open make time. Both are for members.
            </p>
          )}
          <div><Link href="/calendar" className="btn-outline btn-sm">Full calendar</Link></div>
        </div>
        <div className="card side stack">
          <h2>What we have made, and what it cost</h2>
          <ImpactFigures summary={summary} compact />
          <div><Link href="/impact" className="btn-outline btn-sm">Costs, purposes and repairs</Link></div>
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
