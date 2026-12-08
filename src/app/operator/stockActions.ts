"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { asStaff, type ActionState } from "@/lib/adminActions";
import { COLLECTIONS } from "@/lib/adminCollections";
import { changeStock } from "@/lib/jobs";

const num = (form: FormData, key: string, label: string, required = true) => {
  const v = String(form.get(key) ?? "").trim();
  if (!v) {
    if (required) throw new Error(`${label} is needed.`);
    return null;
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1000000) throw new Error(`${label} must be a number.`);
  return n;
};

function refresh() {
  revalidatePath("/operator/stock");
  revalidatePath("/admin/materials");
  revalidatePath("/profile");
}

/** New spools: add to an existing material, or create a new type and colour. */
export async function addStock(_: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const s = await getSettings();
    let materialId = String(form.get("materialId") ?? "");
    const count = Math.round(num(form, "count", "Number of spools") ?? 1);
    if (count < 1 || count > 100) throw new Error("Number of spools must be between 1 and 100.");
    const weight = num(form, "weight", "Weight each")!;
    const cost = num(form, "cost", "Cost each", false);
    const threshold = num(form, "threshold", "Alert below", false);
    const brand = String(form.get("brand") ?? "").trim().slice(0, 120) || null;

    if (materialId === "new") {
      const type = String(form.get("type") ?? "").trim().slice(0, 120);
      const colour = String(form.get("colour") ?? "").trim().slice(0, 120);
      if (!type || !colour) throw new Error("Give the type and colour for a new material.");
      const fill = COLLECTIONS.materials.fields.find((f) => f.key === "type")?.fills?.[type] ?? {};
      const ref = await db().collection("materials").add({
        type,
        colour,
        brand,
        costPerKg: cost !== null && weight > 0 ? Math.round((cost / weight) * 1000 * 100) / 100 : null,
        gramsRemaining: 0,
        lowStockThresholdGrams: threshold,
        densityGcm3: fill.densityGcm3 ?? null,
        diameterMm: fill.diameterMm ?? 1.75,
        active: true,
        createdBy: actor.uid,
        createdByName: actor.name,
        createdAt: FieldValue.serverTimestamp(),
      });
      materialId = ref.id;
    } else {
      const ref = db().collection("materials").doc(materialId);
      if (!(await ref.get()).exists) throw new Error("Choose a material.");
      const updates: Record<string, unknown> = {};
      if (threshold !== null) updates.lowStockThresholdGrams = threshold;
      if (brand) updates.brand = brand;
      if (Object.keys(updates).length) await ref.update(updates);
    }
    const batch = db().batch();
    for (let i = 0; i < count; i++) {
      batch.set(db().collection("spools").doc(), {
        material: materialId,
        startGrams: weight,
        remainingGrams: weight,
        cost,
        brand,
        finished: false,
        receivedAt: FieldValue.serverTimestamp(),
        addedBy: actor.uid,
      });
    }
    await batch.commit();
    await changeStock(materialId, count * weight, "added", actor, s, null, `${count} spool${count === 1 ? "" : "s"} of ${weight} g`);
    refresh();
    return `Added ${count} spool${count === 1 ? "" : "s"} (${count * weight} g).`;
  });
}

/** Sets a material's stock after weighing the spools. */
export async function adjustStock(materialId: string, _: ActionState, form: FormData): Promise<ActionState> {
  return asStaff(["operator"], async (actor) => {
    const s = await getSettings();
    const grams = num(form, "grams", "Weighed grams")!;
    const snap = await db().collection("materials").doc(materialId).get();
    if (!snap.exists) throw new Error("Material not found.");
    const delta = grams - Number(snap.data()?.gramsRemaining ?? 0);
    await changeStock(materialId, delta, "adjusted", actor, s, null, String(form.get("note") ?? "").trim().slice(0, 300) || "Weighed");
    refresh();
    return `Set to ${grams} g.`;
  });
}
