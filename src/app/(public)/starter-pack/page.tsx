import { pageHtml } from "@/lib/content";
import { getSettingsSafe } from "@/lib/settings/safe";

export const metadata = { title: "Starter pack" };

export default async function StarterPackPage() {
  const html = await pageHtml("starter-pack", await getSettingsSafe());
  return (
    <div className="wrap page">
      <div className="stack" style={{ gap: 6 }}>
        <h1>Starter pack</h1>
        <p className="lead">What you need to know and have to get started.</p>
      </div>
      <article className="prose" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
