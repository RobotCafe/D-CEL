import { notFound } from "next/navigation";
import Link from "next/link";
import { AGREEMENTS } from "@/lib/agreements";
import { agreementHtml } from "@/lib/content";
import { getSettingsSafe } from "@/lib/settings/safe";

export async function generateMetadata({ params }: PageProps<"/terms/[doc]">) {
  const { doc } = await params;
  return { title: AGREEMENTS.find((a) => a.id === doc)?.title ?? "Terms" };
}

export default async function AgreementPage({ params }: PageProps<"/terms/[doc]">) {
  const { doc } = await params;
  const a = AGREEMENTS.find((x) => x.id === doc);
  if (!a) notFound();
  const html = await agreementHtml(a.id, await getSettingsSafe());
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <Link href="/terms" className="small">All terms</Link>
        <h1>{a.title}</h1>
        <div className="muted small">Version {a.version}</div>
      </div>
      <article className="prose" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
