import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/firebase/admin";
import { HEADER_SIGNATURE, HEADER_TIMESTAMP, verifyPartnerCall } from "@/lib/partnerSigning";
import { parseBridgeReport } from "@/lib/bridgeRules";
import { applyBridgeReport } from "@/lib/printers";

/**
 * The printer bridge at the space posts here (outbound only, so no ports are
 * opened on the school network). Signed like the check-in app calls, with
 * BRIDGE_SECRET: x-dcel-timestamp and x-dcel-signature over
 * "timestamp.POST./api/bridge/status.body". The bridge holds no Firebase keys.
 */
export async function POST(req: NextRequest) {
  const body = await req.text();
  if (body.length > 64_000) return NextResponse.json({ error: "Too large." }, { status: 413 });
  const v = verifyPartnerCall(env("BRIDGE_SECRET") ?? "", {
    method: "POST",
    path: req.nextUrl.pathname + req.nextUrl.search,
    body,
    timestamp: req.headers.get(HEADER_TIMESTAMP),
    signature: req.headers.get(HEADER_SIGNATURE),
  });
  if (!v.ok) return NextResponse.json({ error: v.reason }, { status: v.reason === "not configured" ? 503 : 401 });
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Expected JSON." }, { status: 400 });
  }
  const report = parseBridgeReport(parsed);
  if (!report) return NextResponse.json({ error: "Report not understood." }, { status: 400 });
  const result = await applyBridgeReport(report);
  return NextResponse.json({ ok: true, ...result });
}
