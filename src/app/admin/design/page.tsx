import { getTheme } from "@/lib/theme/store";
import { BODY_FONTS, HEADING_FONTS } from "@/lib/theme/definitions";
import { DesignEditor } from "./DesignEditor";

export const metadata = { title: "Design" };

export default async function DesignPage() {
  const theme = await getTheme();
  const all = Array.from(new Set([...HEADING_FONTS, ...BODY_FONTS]));
  const href = `https://fonts.googleapis.com/css2?${all.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;600;700`).join("&")}&display=swap`;
  return (
    <div className="wrap page">
      {/* Every vetted font, so the preview can show each one. */}
      <link rel="stylesheet" href={href} />
      <div className="stack" style={{ gap: 6 }}>
        <h1>Design</h1>
        <p className="lead">Change the site&apos;s colours and fonts without a deploy. Changes are logged like any other setting.</p>
      </div>
      <DesignEditor initial={theme} />
    </div>
  );
}
