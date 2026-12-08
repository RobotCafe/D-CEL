import { getSettingsSafe } from "@/lib/settings/safe";
import { getSession, hasRole } from "@/lib/session";
import { Brand } from "./Brand";
import { HeaderNav, type View } from "./HeaderNav";

/**
 * The header on every page. Four views, each with its own colour: the public
 * site (light), the member view (green), the operator view (amber) and the
 * admin view (dark). Signed-out visitors only see the public site.
 */
export async function SiteHeader() {
  const [s, session] = await Promise.all([getSettingsSafe(), getSession().catch(() => null)]);
  const m = session?.member ?? null;
  const operator = !!m && hasRole(m, "operator");
  const admin = !!m && hasRole(m, "admin");
  const views: { key: View; label: string; href: string }[] = m
    ? [
        { key: "public", label: "Public site", href: "/" },
        { key: "member", label: "Member", href: "/dashboard" },
        ...(operator ? [{ key: "operator" as const, label: "Operator", href: "/operator" }] : []),
        ...(admin ? [{ key: "admin" as const, label: "Admin", href: "/admin" }] : []),
      ]
    : [];
  const links: Record<View, { href: string; label: string }[]> = {
    public: [
      { href: "/", label: "Home" },
      { href: "/calendar", label: "Calendar" },
      { href: "/queue", label: "Queue" },
      { href: "/gallery", label: "Gallery" },
      { href: "/impact", label: "Impact" },
      { href: "/starter-pack", label: "Starter pack" },
      { href: "/terms", label: "Terms" },
    ],
    member: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/requests", label: "My requests" },
      { href: "/requests/new", label: "New request" },
      ...(m && hasRole(m, "committee") ? [{ href: "/review", label: "Review requests" }] : []),
      { href: "/profile", label: "Profile" },
    ],
    operator: [
      { href: "/operator", label: "Today" },
      { href: "/operator/kiosk", label: "Check-in" },
      { href: "/operator/sessions", label: "Sessions" },
      { href: "/operator/stock", label: "Stock" },
      { href: "/operator/cash", label: "Cash box" },
      { href: "/operator/incidents", label: "Incidents" },
    ],
    admin: [
      { href: "/admin", label: "Overview" },
      { href: "/admin/roles", label: "Roles" },
      { href: "/admin/settings", label: "Settings" },
      { href: "/admin/programs", label: "Programs" },
      { href: "/admin/groups", label: "Groups" },
      { href: "/admin/printers", label: "Printers" },
      { href: "/admin/printer-status", label: "Printer status" },
      { href: "/admin/materials", label: "Materials" },
      { href: "/admin/gallery", label: "Gallery" },
      { href: "/admin/zeffy", label: "Zeffy" },
      { href: "/admin/reports", label: "Reports" },
      { href: "/admin/incidents", label: "Incidents" },
      { href: "/admin/data-requests", label: "Data requests" },
      { href: "/admin/design", label: "Design" },
    ],
  };
  return <HeaderNav brand={<Brand name={String(s.siteName)} />} views={views} links={links} signedIn={!!m} />;
}
