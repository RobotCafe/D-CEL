import { NextResponse, type NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/firebase/admin";
import { normaliseEmail } from "@/lib/members";
import { localDate } from "@/lib/queueRules";
import { sessionsOn } from "@/lib/sessions";
import { verifyIncoming } from "@/lib/partner";

/**
 * The check-in app tells D-CEL that someone checked in, so the show-up rule
 * counts it. POST {"email" or "id", "date"?: "YYYY-MM-DD"} (signed). Checking in
 * twice on one day is harmless.
 */
export async function POST(req: NextRequest) {
  const v = await verifyIncoming(req, "check-in");
  if (!v.ok) return NextResponse.json({ error: v.reason }, { status: v.status });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(v.body || "{}");
  } catch {
    return NextResponse.json({ error: "Expected JSON." }, { status: 400 });
  }
  const today = localDate(new Date());
  const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : today;
  if (date > today) return NextResponse.json({ error: "Date is in the future." }, { status: 400 });

  let ref: FirebaseFirestore.DocumentReference | null = null;
  if (typeof body.id === "string" && /^[A-Za-z0-9]{10,40}$/.test(body.id)) ref = db().collection("members").doc(body.id);
  else if (typeof body.email === "string") {
    const snap = await db().collection("members").where("email", "==", normaliseEmail(body.email)).limit(1).get();
    ref = snap.empty ? null : snap.docs[0].ref;
  }
  const m = ref ? (await ref.get()).data() : undefined;
  if (!ref || !m || m.deleted) return NextResponse.json({ member: false }, { status: 404 });

  const [session] = await sessionsOn(date);
  const cref = db().collection("checkIns").doc(`${date}_${ref.id}`);
  const created = await cref
    .create({ member: ref.id, memberName: m.name ?? m.email, session: session?.id ?? null, date, at: FieldValue.serverTimestamp(), by: "checkin-app", byName: "Check-in app" })
    .then(() => true, () => false);
  if (created && (!m.lastCheckIn || m.lastCheckIn < date)) await ref.update({ lastCheckIn: date });
  return NextResponse.json({ ok: true, member: true, id: ref.id, alreadyCheckedIn: !created });
}
