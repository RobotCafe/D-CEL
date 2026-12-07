export function ActionMessage({ state }: { state: { ok?: string; error?: string } }) {
  return (
    <div aria-live="polite">
      {state.ok ? <div className="success small">{state.ok}</div> : null}
      {state.error ? <div className="error small">{state.error}</div> : null}
    </div>
  );
}
