"use client";
import { useActionState, useState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import { checkIn } from "../actions";

export interface KioskMember {
  id: string;
  name: string;
  optOut: boolean;
  checkedIn: boolean;
}

/** Members find their name and tap to check in. Names show only after typing. */
export function Kiosk({ members }: { members: KioskMember[] }) {
  const [q, setQ] = useState("");
  const [state, run, pending] = useActionState<ActionState, FormData>(checkIn, {});
  const term = q.trim().toLowerCase();
  const matches = term.length >= 2 ? members.filter((m) => m.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(term)) || m.name.toLowerCase().startsWith(term)).slice(0, 8) : [];
  return (
    <div className="stack">
      <label className="field" style={{ fontSize: 18 }}>
        Find your name
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Start typing your first or last name" style={{ fontSize: 20, padding: 14 }} autoComplete="off" />
      </label>
      <ul className="list">
        {matches.map((m) => (
          <li key={m.id} className="row" style={{ justifyContent: "space-between" }}>
            <span style={{ fontSize: 18, fontWeight: 600 }}>
              {m.name} {m.optOut ? <span className="pill warn">Please do not photograph me</span> : null}
            </span>
            <form action={run}>
              <input type="hidden" name="memberId" value={m.id} />
              <button className="btn" disabled={pending} onClick={() => setTimeout(() => setQ(""), 0)}>
                {m.checkedIn ? "Checked in ✓" : "Tap to check in"}
              </button>
            </form>
          </li>
        ))}
        {term.length >= 2 && matches.length === 0 ? <li className="muted">No member by that name. Not a member yet? Anyone can join: sign up on your phone.</li> : null}
      </ul>
      <div style={{ fontSize: 18 }}><ActionMessage state={state} /></div>
    </div>
  );
}
