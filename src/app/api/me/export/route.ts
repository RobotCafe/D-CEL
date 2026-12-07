import { NextResponse } from "next/server";
import { AccessError, assertMember } from "@/lib/session";
import { exportMemberData, logDataRequest } from "@/lib/dataRequests";
import { getSettings } from "@/lib/settings/store";

/** Download of everything held about the signed-in member. Logged as a data request. */
export async function GET() {
  try {
    const { member } = await assertMember();
    const data = await exportMemberData(member);
    const s = await getSettings();
    await logDataRequest(member, "export", Number(s.dataRequestResponseDays ?? 30), "done");
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="my-dcel-data-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AccessError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
