import { pageHtml } from "@/lib/content";
import { getSettingsSafe } from "@/lib/settings/safe";

export const metadata = { title: "Design rules" };

export default async function DesignRulesPage() {
  const html = await pageHtml("design-rules", await getSettingsSafe());
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Design rules</h1>
        <p className="lead">What prints well on our printers, and how to design parts that fit.</p>
      </div>
      <article className="prose" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
