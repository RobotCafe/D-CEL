import Link from "next/link";
import { readSummary } from "@/lib/summary";
import { ImpactFigures } from "@/components/ImpactFigures";

export const metadata = { title: "Impact" };

const dateFmt = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "America/Vancouver" });

// Public: totals from summary/public only, never member records.
export default async function ImpactPage() {
  const summary = await readSummary().catch(() => null);
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>What we have made, and what it cost</h1>
        <p className="lead">
          The whole picture, not only the good news: every gram of plastic we print counts here, failed prints included.
          We do not estimate the waste we avoided, because that number would be mostly guesswork.
        </p>
      </div>
      <section className="card">
        <ImpactFigures summary={summary} />
      </section>
      <p className="small muted">
        {summary?.since ? `Since ${dateFmt.format(new Date(`${summary.since}T12:00:00`))}. ` : ""}
        {summary?.updatedAt ? `Updated ${dateFmt.format(summary.updatedAt)}. ` : ""}
        Electricity is measured with a smart plug on each printer; until the plugs are in, it is estimated from an average draw.
        See the <Link href="/gallery">gallery</Link> for photos of finished prints.
      </p>
    </div>
  );
}
