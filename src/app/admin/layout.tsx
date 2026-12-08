import { requireRole } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { Brand } from "@/components/Brand";
import { NavLinks } from "@/components/NavLinks";
import { SignOutButton } from "@/components/SignOutButton";

export const metadata = { title: { default: "Admin", template: "%s · Admin" } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireRole("admin");
  const s = await getSettings();
  const links = [
    { href: "/admin/roles", label: "Roles" },
    { href: "/admin/settings", label: "Settings" },
    { href: "/admin/design", label: "Design" },
    { href: "/admin/programs", label: "Programs" },
    { href: "/admin/groups", label: "Groups" },
    { href: "/admin/printers", label: "Printers" },
    { href: "/admin/printer-status", label: "Printer status" },
    { href: "/admin/materials", label: "Materials" },
    { href: "/admin/gallery", label: "Gallery" },
    { href: "/admin/incidents", label: "Incidents" },
    { href: "/admin/zeffy", label: "Zeffy" },
    { href: "/admin/reports", label: "Reports" },
    { href: "/admin/data-requests", label: "Data requests" },
  ];
  return (
    <>
      <header className="band-header">
        <div className="wrap" style={{ display: "flex", flexWrap: "wrap", gap: "12px 28px", alignItems: "center", justifyContent: "space-between", padding: "18px 48px" }}>
          <div className="row" style={{ gap: 16 }}>
            <Brand name={`${s.siteShortName} Admin`} href="/admin" />
          </div>
          <NavLinks links={links} />
          <div className="row" style={{ gap: 8 }}>
            <a href="/operator" style={{ color: "var(--bg)" }} className="small">Operator</a>
            <a href="/dashboard" style={{ color: "var(--bg)" }} className="small">Member view</a>
            <SignOutButton className="btn-quiet" />
          </div>
        </div>
      </header>
      <main>{children}</main>
    </>
  );
}
