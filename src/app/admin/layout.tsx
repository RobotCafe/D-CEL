import { requireRole } from "@/lib/session";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = { title: { default: "Admin", template: "%s · Admin" } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireRole("admin");
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
    </>
  );
}
