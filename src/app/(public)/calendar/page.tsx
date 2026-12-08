import Link from "next/link";
import { getSession, memberGate } from "@/lib/session";
import { sessionDateLabel, sessionTimes, sessionTitle, signupsFor, upcomingSessions } from "@/lib/sessions";
import { ActionForm } from "@/components/ActionForm";
import { toggleSignup } from "./actions";

export const metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const session = await getSession().catch(() => null);
  const canSign = session ? (await memberGate(session.member)).state === "ok" : false;
  const sessions = (await upcomingSessions()).slice(0, 16);
  const signups = await signupsFor(sessions.map((s) => s.id));
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Calendar</h1>
        <p className="lead">Wednesday is a scheduled workshop. Thursday is open make time. Checking in at either counts as showing up for printing.</p>
      </div>
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0, gap: 14 }}>
        {sessions.map((s) => {
          const info = signups.get(s.id);
          const mine = !!session && !!info?.members.has(session.member.id);
          const left = s.capacity !== null ? Math.max(0, s.capacity - (info?.count ?? 0)) : null;
          return (
            <li key={s.id} className="card" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center" }}>
              <div className="stack" style={{ gap: 4 }}>
                <div className="eyebrow">{sessionDateLabel(s.date, { weekday: "short", day: "numeric", month: "short" })} · {sessionTimes(s)}</div>
                <h2 style={{ fontSize: 20 }}>{sessionTitle(s)}</h2>
                <div className="small muted">
                  {s.notes || (s.type === "workshop" ? "We pair up and learn together." : "Drop in.")}
                  {s.type === "open" ? (s.printersLoading ? " Printers are loading." : " Printers are not loading this time.") : ""}
                </div>
              </div>
              <div className="stack" style={{ gap: 6, alignItems: "flex-end" }}>
                <span className="small">
                  {s.type === "workshop"
                    ? left !== null ? `${left} spot${left === 1 ? "" : "s"} left` : "Sign-up open"
                    : `${info?.count ?? 0} RSVP${info?.count === 1 ? "" : "s"} so far`}
                </span>
                {canSign ? (
                  <ActionForm
                    action={toggleSignup.bind(null, s.id)}
                    submit={mine ? (s.type === "workshop" ? "Cancel my place" : "Remove RSVP") : s.type === "workshop" ? "Sign up" : "RSVP (optional)"}
                    button={mine ? "btn-outline btn-sm ink" : s.type === "workshop" ? "btn btn-sm" : "btn-outline btn-sm"}
                  />
                ) : session ? null : (
                  <Link href="/sign-in" className="small">Sign in to sign up</Link>
                )}
              </div>
            </li>
          );
        })}
        {sessions.length === 0 ? <li className="muted">No sessions are scheduled yet.</li> : null}
      </ul>
    </div>
  );
}
