"use server";
import { revalidatePath } from "next/cache";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { asAdmin, type ActionState } from "@/lib/adminActions";
import { COLLECTIONS, parseRecord, type CollectionSpec } from "@/lib/adminCollections";

/** Creates or updates a program, group or printer. */
export async function saveRecord(name: CollectionSpec["name"], id: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  return asAdmin(async (actor) => {
    const spec = COLLECTIONS[name];
    if (!spec) throw new Error("Unknown list.");
    const values = parseRecord(spec, form);
    const col = db().collection(spec.name);
    if (id) {
      await col.doc(id).update({ ...values, updatedBy: actor.uid, updatedByName: actor.name, updatedAt: FieldValue.serverTimestamp() });
    } else {
      await col.add({ ...values, createdBy: actor.uid, createdByName: actor.name, createdAt: FieldValue.serverTimestamp() });
    }
    revalidatePath(`/admin/${spec.name}`);
    return id ? "Saved." : `Added the ${spec.singular}.`;
  });
}
