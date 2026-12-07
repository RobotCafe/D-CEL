// The site's look, editable by admins at /admin/design and applied through CSS
// variables. Pure functions only: safe to import from client and server.

export interface Theme {
  background: string;
  text: string;
  accent: string;
  secondary: string;
  band: string;
  highlight: string;
  ok: string;
  warn: string;
  danger: string;
  headingFont: string;
  bodyFont: string;
  radius: number;
  logoUrl: string | null;
  preset: string | null;
}

export const COLOUR_FIELDS: { key: keyof Theme; label: string; hint: string }[] = [
  { key: "background", label: "Background", hint: "Page paper" },
  { key: "text", label: "Text", hint: "Ink" },
  { key: "accent", label: "Accent", hint: "Buttons and links" },
  { key: "secondary", label: "Secondary", hint: "Notes and youth notices" },
  { key: "band", label: "Dark band", hint: "Staff headers" },
  { key: "highlight", label: "Highlight", hint: "Current item on a dark band" },
  { key: "ok", label: "Status: good", hint: "Available, done" },
  { key: "warn", label: "Status: attention", hint: "Running low, waiting" },
  { key: "danger", label: "Status: stop", hint: "Out of stock, failed print" },
];

/** Vetted Google Fonts. Only these can be chosen, so the page always loads. */
export const HEADING_FONTS = ["Space Grotesk", "Fraunces", "Work Sans", "Lexend", "Atkinson Hyperlegible"];
export const BODY_FONTS = ["Inter", "Source Sans 3", "Atkinson Hyperlegible", "Work Sans", "Lexend"];

export const DEFAULT_THEME: Theme = {
  background: "#F6F3EC",
  text: "#1F2421",
  accent: "#2F6B4F",
  secondary: "#9A5B16",
  band: "#1F2421",
  highlight: "#9FD5B6",
  ok: "#2F6B4F",
  warn: "#9A5B16",
  danger: "#A33A2B",
  headingFont: "Space Grotesk",
  bodyFont: "Inter",
  radius: 12,
  logoUrl: null,
  preset: "Workshop",
};

export const PRESETS: Record<string, Partial<Theme>> = {
  Workshop: { ...DEFAULT_THEME },
  Forest: {
    background: "#EEF2EC",
    text: "#17251D",
    accent: "#235C3F",
    secondary: "#7A4E12",
    band: "#17251D",
    highlight: "#B9E3C6",
    ok: "#235C3F",
    warn: "#7A4E12",
    danger: "#9A2F22",
    headingFont: "Fraunces",
    bodyFont: "Source Sans 3",
    radius: 8,
  },
  "High contrast": {
    background: "#FFFFFF",
    text: "#000000",
    accent: "#00502E",
    secondary: "#6B3A00",
    band: "#000000",
    highlight: "#FFE066",
    ok: "#00502E",
    warn: "#6B3A00",
    danger: "#8A0000",
    headingFont: "Atkinson Hyperlegible",
    bodyFont: "Atkinson Hyperlegible",
    radius: 4,
  },
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Validates untrusted theme input; unknown or bad values fall back to the default. */
export function sanitizeTheme(input: Partial<Record<keyof Theme, unknown>>): Theme {
  const t: Theme = { ...DEFAULT_THEME };
  for (const { key } of COLOUR_FIELDS) {
    const v = input[key];
    if (typeof v === "string" && HEX.test(v)) (t[key] as string) = v.toUpperCase();
  }
  if (typeof input.headingFont === "string" && HEADING_FONTS.includes(input.headingFont)) t.headingFont = input.headingFont;
  if (typeof input.bodyFont === "string" && BODY_FONTS.includes(input.bodyFont)) t.bodyFont = input.bodyFont;
  const r = Number(input.radius);
  if (Number.isFinite(r) && r >= 0 && r <= 32) t.radius = Math.round(r);
  if (typeof input.logoUrl === "string" && /^https:\/\//.test(input.logoUrl)) t.logoUrl = input.logoUrl;
  else t.logoUrl = null;
  t.preset = typeof input.preset === "string" && input.preset in PRESETS ? input.preset : null;
  return t;
}

/** CSS custom properties for a theme, applied on <html>. */
export function themeCssVars(t: Theme): Record<string, string> {
  return {
    "--bg": t.background,
    "--ink": t.text,
    "--accent": t.accent,
    "--secondary": t.secondary,
    "--band": t.band,
    "--highlight": t.highlight,
    "--ok": t.ok,
    "--warn": t.warn,
    "--danger": t.danger,
    "--radius": `${t.radius}px`,
    "--font-heading": `"${t.headingFont}", system-ui, sans-serif`,
    "--font-body": `"${t.bodyFont}", system-ui, sans-serif`,
  };
}

export function googleFontsHref(t: Theme): string {
  const fams = Array.from(new Set([t.headingFont, t.bodyFont]));
  const q = fams.map((f) => `family=${f.replace(/ /g, "+")}:wght@400;500;600;700`).join("&");
  return `https://fonts.googleapis.com/css2?${q}&display=swap`;
}

// WCAG 2 contrast ratio between two #RRGGBB colours.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export const MIN_CONTRAST = 4.5;

/** The pairs the design page checks, with their ratios. */
export function contrastChecks(t: Theme) {
  return [
    { label: "Text on background", ratio: contrastRatio(t.text, t.background) },
    { label: "White on accent (buttons)", ratio: contrastRatio("#FFFFFF", t.accent) },
    { label: "Accent on background (links)", ratio: contrastRatio(t.accent, t.background) },
    { label: "Background on dark band", ratio: contrastRatio(t.background, t.band) },
    { label: "Highlight on dark band", ratio: contrastRatio(t.highlight, t.band) },
  ].map((c) => ({ ...c, passes: c.ratio >= MIN_CONTRAST }));
}
