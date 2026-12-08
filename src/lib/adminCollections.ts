// Simple admin-managed lists: programs, groups, printers and materials. Field specs are
// shared by the page, the form and the server action that validates input.

export interface FieldSpec {
  key: string;
  label: string;
  type: "text" | "longtext" | "number" | "email" | "boolean" | "select";
  required?: boolean;
  hint?: string;
  /** For select: a static list, or "ageGroups" / "programs" filled at runtime. */
  options?: string[] | "ageGroups" | "programs";
}

export interface CollectionSpec {
  name: "programs" | "groups" | "printers" | "materials";
  title: string;
  singular: string;
  intro: string;
  titleField: string;
  fields: FieldSpec[];
}

export const COLLECTIONS: Record<CollectionSpec["name"], CollectionSpec> = {
  programs: {
    name: "programs",
    title: "Programs",
    singular: "program",
    intro: "Each workshop series or other program. Programs come first for print time, and funder reports count attendance by program.",
    titleField: "title",
    fields: [
      { key: "title", label: "Title", type: "text", required: true, hint: "For example, Creative Eco Hub workshops" },
      { key: "funder", label: "Funder", type: "text", hint: "For example, CFEC" },
      { key: "audience", label: "Audience", type: "text" },
      { key: "ageGroup", label: "Age group", type: "select", options: "ageGroups" },
      { key: "schedule", label: "Schedule", type: "text", hint: "For example, Wednesdays 4:30 to 7:30 pm" },
      { key: "capacity", label: "Capacity", type: "number" },
      { key: "active", label: "Active", type: "boolean" },
    ],
  },
  groups: {
    name: "groups",
    title: "Groups",
    singular: "group",
    intro: "Outside groups using the space, such as a school class. Reports count by group and age, never names.",
    titleField: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "contactName", label: "Contact name", type: "text" },
      { key: "contactEmail", label: "Contact email", type: "email" },
      { key: "ageGroup", label: "Age group", type: "select", options: "ageGroups" },
      { key: "programId", label: "Linked program", type: "select", options: "programs" },
      { key: "active", label: "Active", type: "boolean" },
    ],
  },
  printers: {
    name: "printers",
    title: "Printers",
    singular: "printer",
    intro: "Printers are a list: nothing in the queue, the bridge or the reports assumes two. Live status arrives with the printer bridge in Phase 5.",
    titleField: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      { key: "model", label: "Model", type: "text", hint: "Creality K2 (confirm the exact model on the machine)" },
      { key: "statusConnection", label: "Status connection", type: "text", hint: "Local address the bridge polls, e.g. 192.168.1.50:7125" },
      { key: "smartPlug", label: "Smart plug", type: "text", hint: "Shelly Plug US Gen4 address or name" },
      { key: "active", label: "Active", type: "boolean" },
    ],
  },
  materials: {
    name: "materials",
    title: "Materials",
    singular: "material",
    intro: "Each filament type and colour. The request form offers only active materials with stock left. Spools, Add stock and automatic deduction arrive with the stock section in Phase 3; until then, set the grams left here.",
    titleField: "label",
    fields: [
      { key: "type", label: "Type", type: "text", required: true, hint: "PLA, PETG..." },
      { key: "colour", label: "Colour", type: "text", required: true, hint: "White, any..." },
      { key: "brand", label: "Brand", type: "text" },
      { key: "costPerKg", label: "Cost per kg ($)", type: "number" },
      { key: "gramsRemaining", label: "Grams left", type: "number", hint: "Total across spools" },
      { key: "lowStockThresholdGrams", label: "Low-stock threshold (g)", type: "number" },
      { key: "densityGcm3", label: "Density (g/cm³)", type: "number", hint: "PLA about 1.24" },
      { key: "diameterMm", label: "Filament diameter (mm)", type: "number", hint: "1.75" },
      { key: "active", label: "Active", type: "boolean" },
    ],
  },
};

/** The name a material is shown by: "PLA, White". */
export function materialLabel(v: Record<string, unknown>) {
  return [v.type, v.colour].filter(Boolean).join(", ");
}

export type RecordValues = Record<string, string | number | boolean | null>;

export function parseRecord(spec: CollectionSpec, form: FormData): RecordValues {
  const out: RecordValues = {};
  for (const f of spec.fields) {
    const raw = form.get(f.key);
    const s = typeof raw === "string" ? raw.trim() : "";
    if (f.type === "boolean") {
      out[f.key] = raw === "on";
      continue;
    }
    if (!s) {
      if (f.required) throw new Error(`${f.label} is needed.`);
      out[f.key] = null;
      continue;
    }
    if (s.length > 500) throw new Error(`${f.label} is too long.`);
    if (f.type === "number") {
      const n = Number(s);
      if (!Number.isFinite(n) || n < 0) throw new Error(`${f.label} must be a number.`);
      out[f.key] = n;
    } else if (f.type === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Error(`${f.label} must be an email address.`);
      out[f.key] = s.toLowerCase();
    } else {
      out[f.key] = s;
    }
  }
  return out;
}
