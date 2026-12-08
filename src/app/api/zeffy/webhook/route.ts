import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/firebase/admin";
import { fetchPayment, handlePayment, logWebhookEvent } from "@/lib/zeffy";
import { paymentObject } from "@/lib/zeffyRules";

// Zeffy calls this when a payment completes. Zeffy does not publish a way to
// sign webhooks, so two checks stand in: the address carries a secret key
// (ZEFFY_WEBHOOK_KEY), and the payment is fetched back from Zeffy's API before
// anything is done with it. The body itself is never trusted.

function keyOk(req: NextRequest) {
  const key = env("ZEFFY_WEBHOOK_KEY");
  const given = req.nextUrl.searchParams.get("key") ?? "";
  if (!key) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!keyOk(req)) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON." }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const raw = paymentObject(body);
  const paymentId = typeof raw.id === "string" ? raw.id : null;
  const eventId = typeof b.id === "string" && b.id !== paymentId ? b.id : `${String(b.type ?? "event")}_${paymentId ?? Date.now()}`;
  const { ref, duplicate } = await logWebhookEvent("zeffy", eventId, body, false);
  if (duplicate) return NextResponse.json({ ok: true, duplicate: true });
  if (!paymentId) {
    await ref.update({ handled: "ignored: no payment id" });
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const payment = await fetchPayment(paymentId);
    if (!payment) {
      await ref.update({ handled: "ignored: Zeffy has no such payment" });
      return NextResponse.json({ ok: true, ignored: true });
    }
    const outcome = await handlePayment(payment, "webhook");
    await ref.update({ handled: outcome.result, flag: outcome.flag, verified: true });
    return NextResponse.json({ ok: true });
  } catch (err) {
    // Let Zeffy try again: forget the event so the retry is not taken as a duplicate.
    console.error("Zeffy webhook failed", err);
    await ref.delete().catch(() => undefined);
    return NextResponse.json({ error: "Try again later." }, { status: 500 });
  }
}
