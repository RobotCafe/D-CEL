import { NextResponse, type NextRequest } from "next/server";
import { AccessError, assertMember } from "@/lib/session";
import { sameOrigin } from "@/lib/http";
import { getSettings } from "@/lib/settings/store";
import { db } from "@/lib/firebase/admin";
import { grantUpload, newRequestId } from "@/lib/requests";

/**
 * Gives the browser a short-lived signed URL to upload one file (a model, or a
 * photo of the broken part) into printFiles/<request id>/. For a new request the
 * id is made here; for a request sent back for changes it must be the member's own.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  try {
    const { member } = await assertMember();
    const body = (await req.json().catch(() => null)) as {
      requestId?: unknown;
      kind?: unknown;
      name?: unknown;
      size?: unknown;
      contentType?: unknown;
    } | null;
    if (!body || (body.kind !== "model" && body.kind !== "photo") || typeof body.name !== "string") {
      return NextResponse.json({ error: "Bad upload." }, { status: 400 });
    }
    let requestId: string;
    if (typeof body.requestId === "string" && body.requestId) {
      if (!/^[A-Za-z0-9]{10,40}$/.test(body.requestId)) return NextResponse.json({ error: "Bad upload." }, { status: 400 });
      const snap = await db().collection("requests").doc(body.requestId).get();
      if (snap.exists && (snap.data()!.member !== member.id || snap.data()!.status !== "changes")) {
        return NextResponse.json({ error: "This request cannot take a new file now." }, { status: 403 });
      }
      requestId = body.requestId;
    } else {
      requestId = newRequestId();
    }
    const s = await getSettings();
    const grant = await grantUpload({
      memberId: member.id,
      requestId,
      kind: body.kind,
      name: body.name,
      size: Number(body.size),
      contentType: typeof body.contentType === "string" ? body.contentType : "",
      maxUploadMb: Number(s.maxUploadMb ?? 50),
    });
    return NextResponse.json(grant, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AccessError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof Error) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
}
