import { getSettingsSafe } from "@/lib/settings/safe";
import { getSession } from "@/lib/session";
import { Brand } from "./Brand";
import { NavLinks } from "./NavLinks";

/** Public header: front page, calendar, queue, gallery, impact and sign-in. */
export async function SiteHeader() {
  const [s, session] = await Promise.all([getSettingsSafe(), getSession().catch(() => null)]);
  const links = [
    { href: "/calendar", label: "Calendar" },
    { href: "/queue", label: "Queue" },
    { href: "/gallery", label: "Gallery" },
    { href: "/impact", label: "Impact" },
    session ? { href: "/dashboard", label: "My dashboard" } : { href: "/sign-in", label: "Sign in" },
  ];
  return (
    <header className="site-header">
      <div className="wrap">
        <Brand name={String(s.siteName)} />
        <NavLinks links={links} />
      </div>
    </header>
  );
}
