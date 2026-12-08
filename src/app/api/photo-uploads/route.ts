import { NextResponse, type NextRequest } from "next/server";
import { AccessError, assertMember } from "@/lib/session";
import { sameOrigin } from "@/lib/http";
import { grantPhotoUpload } from "@/lib/photos";

/** Signed URLs for one photo of a printed object, in two sizes. Operators and admins only. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  try {
    const { member } = await assertMember("operator");
    return NextResponse.json(await grantPhotoUpload(member.id), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AccessError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof Error) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
}
