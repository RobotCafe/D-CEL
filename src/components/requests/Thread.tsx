import type { Message } from "@/lib/requests";

const fmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });

const DECISION_LABEL = { approve: "Approved", changes: "Asked for changes", decline: "Declined" } as const;

/**
 * The conversation about a request. Members see "the group" rather than
 * individual names; review group members see who wrote what.
 */
export function Thread({ messages, viewer }: { messages: Message[]; viewer: "member" | "committee" }) {
  if (messages.length === 0) return <p className="small muted" style={{ margin: 0 }}>No messages yet.</p>;
  return (
    <ul className="thread">
      {messages.map((m) => (
        <li key={m.id} className={m.side}>
          <div className="tiny muted">
            {m.side === "committee" ? (viewer === "committee" ? `${m.byName} (review group)` : "The group") : viewer === "member" ? "You" : m.byName}
            {m.at ? ` · ${fmt.format(m.at)}` : ""}
            {m.decision ? <> · <strong>{DECISION_LABEL[m.decision]}</strong></> : null}
          </div>
          <div style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>
        </li>
      ))}
    </ul>
  );
}
