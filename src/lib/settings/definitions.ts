// Every rule, number and threshold the brief names lives here as a setting.
// Admins edit them at /admin/settings; nothing below may be hard-coded elsewhere.
// A null default means "blank until the board sets it": the UI shows a placeholder.

export type SettingType =
  | "number"
  | "money"
  | "boolean"
  | "text"
  | "longtext"
  | "url"
  | "select"
  | "list"
  | "flags";

export type SettingGroup = "Rules" | "Money" | "Privacy" | "Site" | "Stock" | "Printers";

export type SettingValue = number | string | boolean | string[] | Record<string, boolean> | null;

export interface SettingDefinition {
  key: string;
  label: string;
  group: SettingGroup;
  type: SettingType;
  default: SettingValue;
  note?: string;
  unit?: string;
  options?: { value: string; label: string }[];
  /** Keys inside a "flags" setting, with labels. */
  flags?: { key: string; label: string }[];
  min?: number;
}

export const SETTINGS: SettingDefinition[] = [
  // Rules
  { key: "activeJobsPerMember", label: "Active jobs per member", group: "Rules", type: "number", default: 2, min: 0, note: "Board sets the real number" },
  { key: "monthlyAllowanceGrams", label: "Monthly allowance for personal prints (grams)", group: "Rules", type: "number", default: null, min: 0, unit: "g", note: "Shown on the request form. Does not roll over." },
  { key: "monthlyAllowanceHours", label: "Monthly allowance for personal prints (print-hours)", group: "Rules", type: "number", default: null, min: 0, unit: "h", note: "Shown on the request form. Does not roll over." },
  { key: "approvalsPerRequest", label: "Review group approvals needed per request", group: "Rules", type: "number", default: 1, min: 1, note: "Board decides who is in the review group" },
  { key: "holdPeriodDays", label: "Hold period for uncollected parts", group: "Rules", type: "number", default: 7, min: 0, unit: "days", note: "Board may change it" },
  { key: "uncollectedCountsAndCharged", label: "Uncollected job still counts and is charged", group: "Rules", type: "boolean", default: true, note: "To be confirmed" },
  { key: "showUpRuleEnabled", label: "Show-up rule", group: "Rules", type: "boolean", default: true, note: "Approved jobs wait until the member checks in at a session" },
  {
    key: "showUpWindow", label: "Show-up rule window", group: "Rules", type: "select", default: "same-day",
    options: [
      { value: "same-day", label: "Same-day check-in" },
      { value: "period", label: "Any session within a set period" },
    ],
    note: "Undecided. The first term starts with same-day.",
  },
  { key: "showUpWindowDays", label: "Show-up rule period (if not same-day)", group: "Rules", type: "number", default: null, min: 1, unit: "days" },
  { key: "showUpWaivable", label: "Show-up rule can be waived with a note", group: "Rules", type: "boolean", default: true },
  { key: "addPrinterWaitThresholdSessions", label: "Wait threshold that signals adding a printer", group: "Rules", type: "number", default: 2, min: 1, unit: "sessions", note: "Board sets it" },

  // Money
  { key: "ratePerGram", label: "Rate per gram", group: "Money", type: "money", default: null, unit: "$/g", note: "Blank until the board approves the rate sheet" },
  { key: "ratePerHour", label: "Rate per print-hour", group: "Money", type: "money", default: null, unit: "$/h", note: "Blank until the board approves the rate sheet" },
  { key: "recoveryLineAmount", label: "Equipment recovery line (per job)", group: "Money", type: "money", default: null, note: "Only if the board adopts it. Change the unit if the rate sheet uses another." },
  { key: "recoveryLineCap", label: "Equipment recovery line: cap", group: "Money", type: "money", default: null, note: "Total to recover before the line stops" },
  { key: "recoveryLineEndDate", label: "Equipment recovery line: end date", group: "Money", type: "text", default: null, note: "YYYY-MM-DD" },
  { key: "pilotFee", label: "Pilot fee", group: "Money", type: "money", default: 0, note: "CFEC would like the pilot free; DICES bursaries cover those who cannot pay" },
  { key: "zeffyPrintCostFormUrl", label: "Print-cost payment form (Zeffy link)", group: "Money", type: "url", default: null, note: "Used by the pay button and the QR code. Blank until the form exists." },
  {
    key: "paymentMethods", label: "Payment methods offered", group: "Money", type: "flags",
    default: { cardTap: true, qr: true, cash: true, bursary: true, waiver: true },
    flags: [
      { key: "cardTap", label: "Card tap" },
      { key: "qr", label: "QR on own phone" },
      { key: "cash", label: "Cash" },
      { key: "bursary", label: "Bursary" },
      { key: "waiver", label: "Waiver" },
    ],
  },
  { key: "cashFloat", label: "Cash float", group: "Money", type: "money", default: null, note: "Counted at open and close" },
  { key: "zeffyPrintCostCampaignId", label: "Zeffy print-cost form: campaign id", group: "Money", type: "text", default: null, note: "Payments to this campaign are matched to jobs. Find it in Admin → Zeffy once a payment has arrived." },
  { key: "zeffyMembershipCampaignId", label: "Zeffy club membership: campaign id", group: "Money", type: "text", default: null, note: "Payments to this campaign create or renew memberships." },
  { key: "membershipTiers", label: "Membership tiers", group: "Money", type: "list", default: [], note: "One per line as name: amount, for example \"Member: 20\". A Zeffy payment of that amount gives that tier. Board decides." },
  { key: "membershipLengthDays", label: "Membership length", group: "Money", type: "number", default: 365, min: 1, unit: "days", note: "From the payment date; renewals extend it" },
  { key: "bursaryContact", label: "How to contact DICES about bursaries", group: "Money", type: "text", default: null, note: "An email address or web link. Used wherever the site says \"contact DICES\"." },

  // Privacy
  { key: "retentionFilesDays", label: "Retention of uploaded print files", group: "Privacy", type: "number", default: null, unit: "days", note: "Placeholder shown in the privacy notice until set" },
  { key: "retentionPhotosDays", label: "Retention of original photos", group: "Privacy", type: "number", default: null, unit: "days", note: "Resized copies follow the gallery" },
  { key: "retentionYouthRecordsDays", label: "Retention of youth records", group: "Privacy", type: "number", default: null, unit: "days" },
  { key: "incidentLogRetentionDays", label: "Incident log retention", group: "Privacy", type: "number", default: null, unit: "days", note: "Ask the insurer" },
  { key: "photoReleaseRequired", label: "Photo release required at sign-up", group: "Privacy", type: "boolean", default: true, note: "Decided: required, with a \"please do not photograph me\" choice" },
  { key: "dataRequestResponseDays", label: "Time to answer a data request", group: "Privacy", type: "number", default: 30, min: 1, unit: "days", note: "Board may change it" },
  {
    key: "ageGroups", label: "Age groups for reports", group: "Privacy", type: "list",
    default: ["Under 18", "18 and over"],
    note: "One per line. Funder reports count by these. CFEC may want finer bands.",
  },

  // Site
  { key: "siteName", label: "Site name", group: "Site", type: "text", default: "Denman Creative Eco Lab" },
  { key: "siteShortName", label: "Short name", group: "Site", type: "text", default: "D-CEL" },
  { key: "siteDomain", label: "Site address", group: "Site", type: "text", default: "dcel.denman.app" },
  {
    key: "signInMethod", label: "Email sign-in method", group: "Site", type: "select", default: "emailLink",
    options: [
      { value: "emailLink", label: "Email link" },
      { value: "password", label: "Password" },
    ],
    note: "Google sign-in is offered either way",
  },
  { key: "maxUploadMb", label: "Largest print file members can upload", group: "Site", type: "number", default: 50, min: 1, unit: "MB" },
  { key: "printerAverageDrawKw", label: "Printer average draw", group: "Site", type: "number", default: null, unit: "kW", note: "Blank until measured with a smart plug. Impact page shows \"estimate\"." },
  {
    key: "prohibitedPrints", label: "What we do not print", group: "Site", type: "list",
    default: [
      "Weapons and parts made to build them",
      "Items intended to harm people",
      "Designs you have no right to use (check the licence)",
    ],
    note: "One per line. Shown on the upload form and in the terms. Lawyer or insurer review pending.",
  },

  // Stock
  { key: "lowStockRecipients", label: "Low-stock alert recipients", group: "Stock", type: "list", default: [], note: "One email per line. Blank means all admins." },
  { key: "lowStockReminderDays", label: "Low-stock reminder interval", group: "Stock", type: "number", default: 7, min: 1, unit: "days" },
  // Printers
  { key: "printerAlertRecipients", label: "Print finished or failed: who gets an email", group: "Printers", type: "list", default: [], note: "One email per line. Blank means no email; the alert still shows in Admin → Printer status." },
  { key: "filamentDifferencePercent", label: "Flag filament difference above", group: "Printers", type: "number", default: 20, min: 1, unit: "%", note: "When the printer's measured filament and the operator's figure differ by more than this" },
  { key: "showExactStockGrams", label: "Show exact stock grams to members", group: "Stock", type: "boolean", default: false, note: "Otherwise members see available, low or out" },
];

export const SETTINGS_BY_KEY: Record<string, SettingDefinition> = Object.fromEntries(
  SETTINGS.map((s) => [s.key, s]),
);

export const SETTING_GROUPS: SettingGroup[] = ["Rules", "Money", "Privacy", "Site", "Stock", "Printers"];

export type Settings = Record<string, SettingValue>;

export function defaultSettings(): Settings {
  return Object.fromEntries(SETTINGS.map((s) => [s.key, structuredClone(s.default)]));
}

/**
 * Parses raw form input for one setting. Returns the typed value or throws an
 * Error with a message fit to show an admin.
 */
export function parseSettingInput(def: SettingDefinition, raw: FormDataEntryValue | FormDataEntryValue[] | null): SettingValue {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  switch (def.type) {
    case "number":
    case "money": {
      const s = str(raw);
      if (s === "") return null;
      const n = Number(s);
      if (!Number.isFinite(n)) throw new Error(`${def.label}: enter a number, or leave it blank.`);
      if (def.min !== undefined && n < def.min) throw new Error(`${def.label}: must be at least ${def.min}.`);
      if (n < 0) throw new Error(`${def.label}: cannot be negative.`);
      return n;
    }
    case "boolean":
      return str(raw) === "true" || str(raw) === "on";
    case "text":
    case "longtext": {
      const s = str(raw);
      return s === "" ? null : s;
    }
    case "url": {
      const s = str(raw);
      if (s === "") return null;
      try {
        const u = new URL(s);
        if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
      } catch {
        throw new Error(`${def.label}: enter a full web address starting with https://`);
      }
      return s;
    }
    case "select": {
      const s = str(raw);
      if (!def.options?.some((o) => o.value === s)) throw new Error(`${def.label}: choose one of the options.`);
      return s;
    }
    case "list":
      return str(raw)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    case "flags": {
      const on = new Set((Array.isArray(raw) ? raw : raw ? [raw] : []).map(str));
      return Object.fromEntries((def.flags ?? []).map((f) => [f.key, on.has(f.key)]));
    }
  }
}

/** Human-readable form of a value, for the change log and the settings list. */
export function formatSettingValue(def: SettingDefinition | undefined, v: SettingValue): string {
  if (v === null || v === undefined || v === "") return "blank";
  if (Array.isArray(v)) return v.length ? v.join("; ") : "none";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "object") {
    const labels = def?.flags ?? [];
    const on = labels.filter((f) => v[f.key]).map((f) => f.label);
    return on.length ? on.join(", ") : "none";
  }
  if (def?.type === "select") return def.options?.find((o) => o.value === v)?.label ?? String(v);
  if (def?.type === "money" && typeof v === "number") {
    const amount = v >= 1 || v === 0 ? v.toFixed(2) : String(Number(v.toFixed(4)));
    return def.unit ? `$${amount} (${def.unit})` : `$${amount}`;
  }
  return def?.unit ? `${v} ${def.unit}` : String(v);
}
