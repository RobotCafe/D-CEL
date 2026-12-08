import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/firebase/admin";
import { memberFromDoc, normaliseEmail } from "@/lib/members";
import { memberGate } from "@/lib/session";
import { verifyIncoming } from "@/lib/partner";
import { membershipActive } from "@/lib/zeffy";

/**
 * For the check-in app: is this person a member, are their agreements current,
 * have they opted out of photos, and is their club membership paid up.
 * GET /api/partner/member?email=... or ?id=... (signed).
 */
export async function GET(req: NextRequest) {
  const v = await verifyIncoming(req, "member");
  if (!v.ok) return NextResponse.json({ error: v.reason }, { status: v.status });

  const email = req.nextUrl.searchParams.get("email");
  const id = req.nextUrl.searchParams.get("id");
  let doc: FirebaseFirestore.DocumentSnapshot | null = null;
  if (id && /^[A-Za-z0-9]{10,40}$/.test(id)) doc = await db().collection("members").doc(id).get();
  else if (email) {
    const snap = await db().collection("members").where("email", "==", normaliseEmail(email)).limit(1).get();
    doc = snap.empty ? null : snap.docs[0];
  } else return NextResponse.json({ error: "Give email or id." }, { status: 400 });

  if (!doc?.exists || doc.data()?.deleted) return NextResponse.json({ member: false });
  const m = memberFromDoc(doc.id, doc.data()!);
  const gate = await memberGate(m);
  return NextResponse.json({
    member: true,
    id: m.id,
    name: m.name,
    agreementsCurrent: gate.state === "ok",
    waitingForGuardian: gate.state === "waiting-for-guardian",
    photoOptOut: m.photoOptOut,
    membership: m.membership ? { tier: m.membership.tier, renewsOn: m.membership.renewsOn, active: membershipActive(m.membership) } : null,
  });
}
