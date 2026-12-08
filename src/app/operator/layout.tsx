import { requireRole } from "@/lib/session";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = { title: { default: "Operator", template: "%s · Operator" } };

export default async function OperatorLayout({ children }: LayoutProps<"/operator">) {
  await requireRole("operator");
  return (
    <>
      <SiteHeader />
      <main>{children}</main>
    </>
  );
}
