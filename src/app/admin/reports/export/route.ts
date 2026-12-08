import { NextResponse, type NextRequest } from "next/server";
import { assertMember } from "@/lib/session";
import { buildReport, readRange } from "@/lib/reports";
import { toCsv } from "@/lib/impactRules";

/** CSV of the funder report for a date range. Admins only; counts and totals, no names. */
export async function GET(req: NextRequest) {
  try {
    await assertMember("admin");
  } catch {
    return NextResponse.json({ error: "Admins only." }, { status: 403 });
  }
  const range = readRange(Object.fromEntries(req.nextUrl.searchParams));
  const r = await buildReport(range);
  const t = r.totals;
  const rows: (string | number | null)[][] = [
    ["D-CEL report", `${range.from ?? "start"} to ${range.to ?? "today"}`],
    [],
    ["Totals"],
    ["Sessions held", r.sessionsHeld],
    ["Check-ins", r.attendanceByProgram.reduce((a, x) => a + x.visits, 0)],
    ["Different people", r.uniquePeople],
    ["Prints finished", t.printsDone],
    ["Failed prints", t.printsFailed],
    ["Plastic printed (kg, failed included)", t.plasticKg],
    ["Print hours", t.printHours],
    ["Electricity (kWh)", t.kWh],
    ["Electricity is an estimate", t.kWhEstimated ? "yes" : "no"],
    ["Cost to run at rate sheet ($)", t.costToRun],
    ["Recovered from members ($)", t.recovered],
    ["Covered by bursaries ($)", t.coveredByBursary],
    ["Confirmed repairs", t.confirmedRepairs],
    ["Photos of finished prints", r.photos],
    ["Safety incidents logged (count only)", r.incidents],
    [],
    ["Attendance by program", "Sessions", "Check-ins", "Different people"],
    ...r.attendanceByProgram.map((x) => [x.label, x.sessions, x.visits, x.people]),
    [],
    ["Attendance by age group", "Check-ins", "Different people"],
    ...r.attendanceByAge.map((x) => [x.label, x.visits, x.people]),
    [],
    ["Prints by program", "Finished", "Failed", "Grams", "Hours", "kWh"],
    ...r.jobsByProgram.map((x) => [x.label, x.prints, x.failed, x.grams, x.hours, x.kWh]),
    [],
    ["Prints by age group", "Finished", "Failed", "Grams", "Hours", "kWh"],
    ...r.jobsByAge.map((x) => [x.label, x.prints, x.failed, x.grams, x.hours, x.kWh]),
    [],
    ["Prints by purpose", "Finished", "Failed", "Grams", "Hours", "kWh"],
    ...r.jobsByPurpose.map((x) => [x.label, x.prints, x.failed, x.grams, x.hours, x.kWh]),
  ];
  const name = `dcel-report-${range.from ?? "start"}-to-${range.to ?? "today"}.csv`;
  return new NextResponse("﻿" + toCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
