"use client";
import { useEffect, useRef, useState } from "react";
import type { AgreementSection } from "@/lib/content";

/**
 * Reading view for an agreement: an "at a glance" grid of one-line summaries,
 * then each section as a card that opens and closes. Clicking a summary, or
 * arriving with #section in the address, opens that section and scrolls to it.
 */
export function AgreementReader({ sections }: { sections: AgreementSection[] }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [openCount, setOpenCount] = useState(0);

  const all = () => Array.from(listRef.current?.querySelectorAll<HTMLDetailsElement>("details") ?? []);
  const count = () => setOpenCount(all().filter((d) => d.open).length);
  const setAll = (open: boolean) => {
    all().forEach((d) => (d.open = open));
    count();
  };
  const go = (id: string) => {
    const d = document.getElementById(id) as HTMLDetailsElement | null;
    if (!d) return;
    d.open = true;
    count();
    d.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    d.classList.remove("flash");
    void d.offsetWidth;
    d.classList.add("flash");
    history.replaceState(null, "", `#${id}`);
  };

  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const raf = requestAnimationFrame(() => go(id)); // after layout, so the scroll lands right
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const withShort = sections.filter((s) => s.short);
  return (
    <>
      {withShort.length ? (
        <section className="stack" aria-labelledby="glance-h">
          <h2 id="glance-h" className="glance-h">At a glance</h2>
          <ol className="glance">
            {withShort.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => go(s.id)}>
                  <span className="glance-n">{String(sections.indexOf(s) + 1).padStart(2, "0")}</span>
                  <strong>{s.title}</strong>
                  <span className="glance-short">{s.short}</span>
                  <span className="glance-more" aria-hidden="true">Read →</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="doc-tools row">
        <h2 className="glance-h" style={{ marginRight: "auto" }}>The full text</h2>
        <button type="button" className="btn-outline btn-sm" onClick={() => setAll(true)} disabled={openCount === sections.length}>Open all</button>
        <button type="button" className="btn-quiet btn-sm" onClick={() => setAll(false)} disabled={openCount === 0}>Close all</button>
      </div>
      <div className="doc-sections" ref={listRef}>
        {sections.map((s, i) => (
          <details key={s.id} id={s.id} className="doc-section" onToggle={count}>
            <summary>
              <span className="glance-n">{String(i + 1).padStart(2, "0")}</span>
              <span className="doc-section-head">
                <span className="doc-section-title">{s.title}</span>
                {s.short ? <span className="doc-section-short">{s.short}</span> : null}
              </span>
              <span className="doc-chevron" aria-hidden="true" />
            </summary>
            <div className="prose doc-body" dangerouslySetInnerHTML={{ __html: s.html }} />
          </details>
        ))}
      </div>
    </>
  );
}
