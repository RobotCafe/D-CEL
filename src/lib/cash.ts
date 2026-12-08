import "server-only";
import { db } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";

/** The float, the cash taken and the expected balance for a day. */
export async function cashTotals(date: string) {
  const [s, cash] = await Promise.all([getSettings(), db().collection("payments").where("date", "==", date).where("method", "==", "cash").get()]);
  const float = typeof s.cashFloat === "number" ? s.cashFloat : 0;
  const taken = Math.round(cash.docs.reduce((t, d) => t + Number(d.data().received ?? 0), 0) * 100) / 100;
  return { float, taken, count: cash.size, expected: Math.round((float + taken) * 100) / 100, floatSet: typeof s.cashFloat === "number" };
}
