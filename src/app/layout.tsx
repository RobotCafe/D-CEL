import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "./globals.css";
import { getTheme } from "@/lib/theme/store";
import { googleFontsHref, themeCssVars } from "@/lib/theme/definitions";
import { getSettingsSafe } from "@/lib/settings/safe";
import { SiteFx } from "@/components/SiteFx";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettingsSafe();
  return {
    title: { default: String(s.siteName), template: `%s · ${s.siteShortName}` },
    description: "A place on Denman to make, repair and learn together.",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = await getTheme();
  return (
    <html lang="en-CA" style={themeCssVars(theme) as CSSProperties}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* Fonts are chosen by admins at runtime from a vetted list, so they load from Google Fonts here. */}
        <link rel="stylesheet" href={googleFontsHref(theme)} />
      </head>
      <body>
        {children}
        <SiteFx />
      </body>
    </html>
  );
}
