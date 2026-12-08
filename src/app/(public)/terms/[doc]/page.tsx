import { notFound } from "next/navigation";
import Link from "next/link";
import { AGREEMENTS } from "@/lib/agreements";
import { agreementSections } from "@/lib/content";
import { getSettingsSafe } from "@/lib/settings/safe";
import { AgreementReader } from "@/components/AgreementReader";

export async function generateMetadata({ params }: PageProps<"/terms/[doc]">) {
  const { doc } = await params;
  return { title: AGREEMENTS.find((a) => a.id === doc)?.title ?? "Terms" };
}

export default async function AgreementPage({ params }: PageProps<"/terms/[doc]">) {
  const { doc } = await params;
  const a = AGREEMENTS.find((x) => x.id === doc);
  if (!a) notFound();
  const { intro, sections, minutes } = await agreementSections(a.id, await getSettingsSafe());
  const others = AGREEMENTS.filter((x) => x.id !== a.id);
  return (
    <div className="wrap page doc-page">
      <div className="stack" style={{ gap: 8 }}>
        <Link href="/terms" className="small">← All terms</Link>
        <h1>{a.title}</h1>
        <div className="row small muted" style={{ gap: 8 }}>
          <span className="pill grey">Version {a.version}</span>
          <span className="pill grey">{sections.length} sections</span>
          <span className="pill grey">About {minutes} min to read</span>
        </div>
      </div>
      {intro.trim() ? <div className="prose lead-prose" dangerouslySetInnerHTML={{ __html: intro }} /> : null}
      <AgreementReader sections={sections} />
      <nav className="doc-others" aria-label="Other agreements">
        <span className="small muted">Also read:</span>
        {others.map((o) => (
          <Link key={o.id} href={`/terms/${o.id}`} className="btn-outline btn-sm">{o.title}</Link>
        ))}
      </nav>
    </div>
  );
}
