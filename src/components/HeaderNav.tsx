"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { SignOutButton } from "./SignOutButton";
import { viewOf, type View } from "@/lib/views";

export type { View };
type L = { href: string; label: string };

/**
 * The one header for every page. The site has four views: the public site,
 * the member view, the operator view and the admin view. The header says
 * which one you are in, in words and in colour, and the switcher (same on
 * every page) shows the views this person can use.
 */
export function HeaderNav({
  brand,
  views,
  links,
  signedIn,
}: {
  brand: React.ReactNode;
  views: { key: View; label: string; href: string }[];
  links: Record<View, L[]>;
  signedIn: boolean;
}) {
  const path = usePathname();
  const view = viewOf(path);
  const current = views.find((v) => v.key === view);
  const homes = new Set(views.map((v) => v.href));
  const isCurrent = (href: string) => (href === "/" || homes.has(href) ? path === href : path === href || path.startsWith(`${href}/`));

  // On a phone the page links are one line that scrolls sideways. Fades and a
  // "more" arrow show when there is more to either side.
  const linksRef = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const nav = linksRef.current;
    if (!nav) return;
    const left = nav.scrollLeft > 4;
    const right = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, []);

  useEffect(() => {
    const nav = linksRef.current;
    if (!nav) return;
    const a = nav.querySelector<HTMLElement>('a[aria-current="page"]');
    const overflows = nav.scrollWidth > nav.clientWidth;
    if (overflows && a) nav.scrollLeft = Math.max(0, a.offsetLeft - nav.offsetLeft - 28);
    measure();
    // The first time a scrolling row is seen, it peeks sideways once to show it moves.
    let t: number | undefined;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (overflows && nav.scrollLeft < 4 && !calm && !sessionStorage.getItem("dcel-peeked")) {
      sessionStorage.setItem("dcel-peeked", "1");
      t = window.setTimeout(() => {
        nav.scrollTo({ left: 56, behavior: "smooth" });
        t = window.setTimeout(() => nav.scrollTo({ left: 0, behavior: "smooth" }), 550);
      }, 700);
    }
    return () => window.clearTimeout(t);
  }, [path, measure]);

  // Measure again when the web font arrives (links get wider) and when the row changes size.
  useEffect(() => {
    const nav = linksRef.current;
    let live = true;
    document.fonts?.ready.then(() => live && measure());
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (nav && ro) {
      ro.observe(nav);
      nav.querySelectorAll("a").forEach((a) => ro.observe(a));
    }
    window.addEventListener("resize", measure);
    return () => {
      live = false;
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, path]);

  const scrollMore = () => {
    const nav = linksRef.current;
    if (nav) nav.scrollBy({ left: nav.clientWidth * 0.7, behavior: "smooth" });
  };

  return (
    <header className={`app-header view-${view}`}>
      <div className="wrap app-header-top">
        <div className="app-header-brand">
          {brand}
          {signedIn && current ? <span className="view-badge">You&apos;re in: {current.label}</span> : null}
        </div>
        {views.length > 1 ? (
          <nav className="view-switch" aria-label="Switch view">
            {views.map((v) => {
              // On a phone only the first word shows ("Public site" becomes "Public").
              const [first, ...rest] = v.label.split(" ");
              return (
                <Link key={v.key} href={v.href} className={`to-${v.key}`} aria-current={view === v.key ? "true" : undefined}>
                  <span>{first}{rest.length ? <span className="label-rest"> {rest.join(" ")}</span> : null}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}
        <div className="app-header-account">
          {signedIn ? <SignOutButton className="btn-quiet header-signout" /> : <Link href="/sign-in" className="btn btn-sm">Sign in</Link>}
        </div>
      </div>
      <div className={`wrap app-header-links${more.left ? " more-left" : ""}${more.right ? " more-right" : ""}`}>
        <nav ref={linksRef} onScroll={measure} className="nav" aria-label={`${current?.label ?? "Site"} pages`}>
          {links[view].map((l) => (
            <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
        <button type="button" className="links-more" onClick={scrollMore} tabIndex={-1} aria-hidden="true">
          <svg viewBox="0 0 16 16" width="16" height="16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </header>
  );
}
