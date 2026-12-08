import { requireRole } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { Brand } from "@/components/Brand";
import { NavLinks } from "@/components/NavLinks";
import { SignOutButton } from "@/components/SignOutButton";

export const metadata = { title: { default: "Operator", template: "%s · Operator" } };

export default async function OperatorLayout({ children }: LayoutProps<"/operator">) {
  await requireRole("operator");
  const s = await getSettings();
  const links = [
    { href: "/operator", label: "Today" },
    { href: "/operator/kiosk", label: "Check-in" },
    { href: "/operator/sessions", label: "Sessions" },
    { href: "/operator/stock", label: "Stock" },
    { href: "/operator/cash", label: "Cash box" },
    { href: "/operator/incidents", label: "Incidents" },
  ];
  return (
    <>
      <header className="band-header">
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "12px 28px", alignItems: "center", justifyContent: "space-between", padding: "18px 48px" }}>
          <Brand name={`${s.siteShortName} Operator`} href="/operator" />
          <NavLinks links={links} />
          <div className="row" style={{ gap: 8 }}>
            <a href="/dashboard" style={{ color: "var(--bg)" }} className="small">Member view</a>
            <SignOutButton className="btn-quiet" />
          </div>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
