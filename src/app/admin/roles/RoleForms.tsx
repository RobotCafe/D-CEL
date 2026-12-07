"use client";
import { useActionState } from "react";
import { ActionMessage } from "@/components/ActionMessage";
import type { ActionState } from "@/lib/adminActions";
import { ROLES, VOLUNTEER_STAGES } from "@/lib/roles";
import { inviteMember, saveMemberRoles } from "./actions";

interface Row {
  id: string;
  roles: string[];
  volunteerStage: string | null;
  orientationDate: string | null;
  ageGroup: string | null;
}

export function MemberRolesForm({ m, ageGroups }: { m: Row; ageGroups: string[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(saveMemberRoles.bind(null, m.id), {});
  return (
    <form action={action} className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: "6px 16px" }}>
        {ROLES.map((r) => (
          <label key={r.id} className="check light" title={r.description}>
            <input type="checkbox" name="roles" value={r.id} defaultChecked={m.roles.includes(r.id)} /> {r.label}
          </label>
        ))}
      </div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ width: 190 }}>
          <span className="hint">Volunteer stage</span>
          <select name="volunteerStage" defaultValue={m.volunteerStage ?? ""}>
            <option value="">Not a volunteer</option>
            {VOLUNTEER_STAGES.map((s, i) => <option key={s.id} value={s.id}>{i + 1}. {s.label}</option>)}
          </select>
        </label>
        <label className="field" style={{ width: 170 }}>
          <span className="hint">Orientation date</span>
          <input type="date" name="orientationDate" defaultValue={m.orientationDate ?? ""} />
        </label>
        {ageGroups.length ? (
          <label className="field" style={{ width: 170 }}>
            <span className="hint">Age group</span>
            <select name="ageGroup" defaultValue={m.ageGroup ?? ""}>
              <option value="">Not given</option>
              {ageGroups.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
        ) : null}
        <button className="btn-outline btn-sm" disabled={pending}>Save</button>
      </div>
      <ActionMessage state={state} />
    </form>
  );
}

export function InviteForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(inviteMember, {});
  return (
    <form action={action} className="stack">
      <label className="field">Email<input type="email" name="email" required /></label>
      <label className="field">Name <span className="hint">optional, used in the email</span><input type="text" name="name" /></label>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
        <legend className="hint" style={{ marginBottom: 6 }}>Starting roles (optional). Everyone becomes a member.</legend>
        {ROLES.map((r) => (
          <label key={r.id} className="check light"><input type="checkbox" name="roles" value={r.id} /> {r.label}</label>
        ))}
      </fieldset>
      <div className="row"><button className="btn" disabled={pending}>Send invitation</button></div>
      <ActionMessage state={state} />
    </form>
  );
}
