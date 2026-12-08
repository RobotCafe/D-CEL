// Simple admin-managed lists: programs, groups, printers and materials. Field specs are
// shared by the page, the form and the server action that validates input.

export interface FieldSpec {
  key: string;
  label: string;
  type: "text" | "longtext" | "number" | "email" | "boolean" | "select" | "combo";
  required?: boolean;
  hint?: string;
  /**
   * For select: a static list, or "ageGroups" / "programs" filled at runtime.
   * For combo: the common choices; values already saved are added, and "Add new"
   * at the top of the list lets an admin type another.
   */
  options?: string[] | "ageGroups" | "programs";
  /** Choosing one of these values fills other fields (e.g. a printer model fills its build volume). */
  fills?: Record<string, Record<string, number | string>>;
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
    intro: "Printers are a list: nothing in the queue, the bridge or the reports assumes two. Choosing a K2 model fills in its build volume from Creality's specifications (K2 260, K2 Pro 300, K2 Plus 350 mm a side); check it against the machine. Uploads are checked against every active printer. Live status arrives with the printer bridge in Phase 5.",
    titleField: "name",
    fields: [
      { key: "name", label: "Name", type: "text", required: true },
      {
        key: "model", label: "Model", type: "combo", options: ["Creality K2", "Creality K2 Pro", "Creality K2 Plus"],
        fills: {
          "Creality K2": { buildXMm: 260, buildYMm: 260, buildZMm: 260 },
          "Creality K2 Pro": { buildXMm: 300, buildYMm: 300, buildZMm: 300 },
          "Creality K2 Plus": { buildXMm: 350, buildYMm: 350, buildZMm: 350 },
        },
      },
      { key: "buildXMm", label: "Build width X (mm)", type: "number", hint: "Filled from the model" },
      { key: "buildYMm", label: "Build depth Y (mm)", type: "number" },
      { key: "buildZMm", label: "Build height Z (mm)", type: "number" },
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
      {
        key: "type", label: "Type", type: "combo", required: true,
        options: ["PLA", "PLA+", "PLA Matte", "PLA Silk", "PETG", "TPU", "ABS", "ASA", "PLA-CF", "PETG-CF", "Nylon (PA)"],
        fills: {
          PLA: { densityGcm3: 1.24, diameterMm: 1.75 }, "PLA+": { densityGcm3: 1.24, diameterMm: 1.75 },
          "PLA Matte": { densityGcm3: 1.24, diameterMm: 1.75 }, "PLA Silk": { densityGcm3: 1.24, diameterMm: 1.75 },
          PETG: { densityGcm3: 1.27, diameterMm: 1.75 }, TPU: { densityGcm3: 1.21, diameterMm: 1.75 },
          ABS: { densityGcm3: 1.04, diameterMm: 1.75 }, ASA: { densityGcm3: 1.07, diameterMm: 1.75 },
          "PLA-CF": { densityGcm3: 1.3, diameterMm: 1.75 }, "PETG-CF": { densityGcm3: 1.3, diameterMm: 1.75 },
          "Nylon (PA)": { densityGcm3: 1.14, diameterMm: 1.75 },
        },
      },
      {
        key: "colour", label: "Colour", type: "combo", required: true,
        options: ["Black", "White", "Grey", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Brown", "Natural", "Clear", "Any colour"],
      },
      { key: "brand", label: "Brand", type: "text" },
      { key: "costPerKg", label: "Cost per kg ($)", type: "number" },
      { key: "gramsRemaining", label: "Grams left", type: "number", hint: "Total across spools" },
      { key: "lowStockThresholdGrams", label: "Low-stock threshold (g)", type: "number" },
      { key: "densityGcm3", label: "Density (g/cm³)", type: "number", hint: "Filled from the type" },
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
