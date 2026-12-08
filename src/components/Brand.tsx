import Link from "next/link";
import { getTheme } from "@/lib/theme/store";
import { DcelMark } from "./DcelMark";

export async function Brand({ name, href = "/" }: { name: string; href?: string }) {
  const theme = await getTheme();
  return (
    <Link href={href} className="brand">
      {theme.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin-set logo from any https host
        <img src={theme.logoUrl} alt="" />
      ) : (
        <DcelMark />
      )}
      {name}
    </Link>
  );
}
