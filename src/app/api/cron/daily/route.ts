import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db, env } from "@/lib/firebase/admin";
import { getSettings } from "@/lib/settings/store";
import { addDays, daysBetween, localDate } from "@/lib/queueRules";
import { emailMember, logEvent, sendLowStock } from "@/lib/jobs";
import { setStatus } from "@/lib/requests";
import { sessionDateLabel } from "@/lib/sessions";
import { writeSummary } from "@/lib/summary";

const SYSTEM = { uid: "system", name: "Daily check" };

function authorised(req: NextRequest) {
  const secret = env("CRON_SECRET");
  const given = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Runs once a day (vercel.json → crons). Sends the reminder the day before a
 * hold ends, releases parts after the hold, repeats low-stock emails on the
 * interval in settings until stock is added, and refreshes the public totals.
 */
export async function GET(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const s = await getSettings();
  const today = localDate(new Date());
  const tomorrow = addDays(today, 1);
  const done = { reminded: 0, released: 0, lowStock: 0 };

  const ready = await db().collection("requests").where("status", "==", "ready").get();
  for (const d of ready.docs) {
    const r = d.data();
    if (!r.holdEnds) continue;
    if (r.holdEnds < today) {
      await db().runTransaction(async (tx) => {
        setStatus(tx, d.id, "ready", "released", SYSTEM, { releasedOn: today });
        logEvent(tx, { job: r.currentJob ?? null, request: d.id, type: "release", effect: s.uncollectedCountsAndCharged !== false ? "counts and is charged" : "does not count" }, SYSTEM);
      });
      done.released++;
    } else if (r.holdEnds <= tomorrow && !r.holdReminded) {
      await emailMember(r.member, `Reminder: please collect ${r.title}`, [`Your print is waiting. The hold ends ${sessionDateLabel(r.holdEnds)}; after that, parts are released.`], d.id, s);
      await d.ref.update({ holdReminded: true });
      done.reminded++;
    }
  }

  const every = typeof s.lowStockReminderDays === "number" ? s.lowStockReminderDays : 7;
  const low = await db().collection("materials").where("lowAlertSentAt", "!=", null).get();
  const due = low.docs.filter((d) => {
    const at = d.data().lowAlertSentAt;
    return at instanceof Timestamp && daysBetween(localDate(at.toDate()), today) >= every && d.data().active !== false;
  });
  if (due.length) {
    await sendLowStock(
      due.map((d) => ({ label: [d.data().type, d.data().colour].filter(Boolean).join(", "), after: Number(d.data().gramsRemaining ?? 0), threshold: d.data().lowStockThresholdGrams ?? null })),
      s,
      true,
    );
    await Promise.all(due.map((d) => d.ref.update({ lowAlertSentAt: FieldValue.serverTimestamp() })));
    done.lowStock = due.length;
  }
  // Public totals for the impact figures (also refreshed after each finished print).
  let summary = "ok";
  await writeSummary().catch((err) => {
    console.error("Summary update failed", err);
    summary = "failed";
  });
  return NextResponse.json({ ok: true, today, ...done, summary });
}
