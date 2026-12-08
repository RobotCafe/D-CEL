import Link from "next/link";
import { getSettingsSafe } from "@/lib/settings/safe";

export async function SiteFooter() {
  const s = await getSettingsSafe();
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div>
          {String(s.siteName)} is run by the Denman Island Community Education Society (DICES), with CFEC funding.
        </div>
        <div>
          <Link href="/terms/terms">Terms and fair access</Link> · <Link href="/terms/photo">Photo release</Link> ·{" "}
          <Link href="/terms/privacy">Privacy notice</Link> · <Link href="/terms/waiver">Waiver</Link>
        </div>
        <div>
          <Link href="/starter-pack">Starter pack</Link> · <Link href="/design-rules">Design rules</Link>
        </div>
      </div>
    </footer>
  );
}
