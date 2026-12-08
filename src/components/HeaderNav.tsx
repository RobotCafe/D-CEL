"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "./SignOutButton";

export type View = "public" | "member" | "operator" | "admin";
type L = { href: string; label: string };

/** Which view a page belongs to, from its address. */
function viewOf(path: string): View {
  if (path === "/operator" || path.startsWith("/operator/")) return "operator";
  if (path === "/admin" || path.startsWith("/admin/")) return "admin";
  if (["/dashboard", "/requests", "/review", "/profile"].some((p) => path === p || path.startsWith(`${p}/`))) return "member";
  return "public";
}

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
  return (
    <header className={`app-header view-${view}`}>
      <div className="wrap app-header-top">
        <div className="row" style={{ gap: 16 }}>
          {brand}
          {signedIn && current ? <span className="view-badge">You&apos;re in: {current.label}</span> : null}
        </div>
        <div className="row" style={{ gap: 12 }}>
          {views.length > 1 ? (
            <nav className="view-switch" aria-label="Switch view">
              {views.map((v) => (
                <Link key={v.key} href={v.href} className={`to-${v.key}`} aria-current={view === v.key ? "true" : undefined}>{v.label}</Link>
              ))}
            </nav>
          ) : null}
          {signedIn ? <SignOutButton className="btn-quiet header-signout" /> : <Link href="/sign-in" className="btn btn-sm">Sign in</Link>}
        </div>
      </div>
      <div className="wrap app-header-links">
        <nav className="nav" aria-label={`${current?.label ?? "Site"} pages`}>
          {links[view].map((l) => (
            <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
