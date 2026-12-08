import { requireMember, hasRole } from "@/lib/session";
import { getSettings } from "@/lib/settings/store";
import { Brand } from "@/components/Brand";
import { NavLinks } from "@/components/NavLinks";
import { SignOutButton } from "@/components/SignOutButton";
import { SiteFooter } from "@/components/SiteFooter";

export default async function MemberLayout({ children }: LayoutProps<"/">) {
  const { member } = await requireMember();
  const s = await getSettings();
  const links = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/requests", label: "My requests" },
    { href: "/calendar", label: "Calendar" },
    { href: "/queue", label: "Queue" },
    ...(hasRole(member, "committee") ? [{ href: "/review", label: "Review" }] : []),
    ...(hasRole(member, "operator") ? [{ href: "/operator", label: "Operator" }] : []),
    { href: "/profile", label: "Profile" },
    ...(hasRole(member, "admin") ? [{ href: "/admin", label: "Admin" }] : []),
  ];
  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Brand name={String(s.siteName)} href="/dashboard" />
          <div className="row" style={{ gap: 20 }}>
            <NavLinks links={links} />
            <SignOutButton />
          </div>
        </div>
      </header>
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
