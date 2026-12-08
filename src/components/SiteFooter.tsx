import Link from "next/link";
import { getSettingsSafe } from "@/lib/settings/safe";
import { DcelMark } from "./DcelMark";

const PARTNERS = {
  dices: "https://dices.ca/",
  school: "https://www.comoxvalleyschools.ca/denman-island-community-school/",
  cfec: "https://www.cfecbc.ca/",
};

export async function SiteFooter() {
  const s = await getSettingsSafe();
  const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid">
        <DcelMark className="dcel-mark footer-mark" />
        <div className="stack" style={{ gap: 10 }}>
          <p className="footer-credit">
            {String(s.siteName)} ({String(s.siteShortName)}) is run in collaboration with the{" "}
            <a href={PARTNERS.dices} {...ext}>Denman Island Community Education Society (DICES)</a> and the{" "}
            <a href={PARTNERS.school} {...ext}>Denman Island Community School</a>, with funding and program support from the{" "}
            <a href={PARTNERS.cfec} {...ext}>Canucks Family Education Centre (CFEC)</a>.
          </p>
          <div>
            <Link href="/terms/terms">Terms and fair access</Link> · <Link href="/terms/photo">Photo release</Link> ·{" "}
            <Link href="/terms/privacy">Privacy notice</Link> · <Link href="/terms/waiver">Waiver</Link>
          </div>
          <div>
            <Link href="/starter-pack">Starter pack</Link> · <Link href="/design-rules">Design rules</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
