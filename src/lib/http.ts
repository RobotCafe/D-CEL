import type { NextRequest } from "next/server";

/** Rejects cross-site requests to cookie-authenticated JSON routes. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.method === "GET";
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}
