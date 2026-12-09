import type { NextRequest } from "next/server";
import { refreshSession } from "@/lib/auth";
import { json, error, preflight, safe, overIpLimit } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/auth/refresh — body { refresh_token }. Swaps a device's refresh token for a new
 * 1-hour sign-in token and a NEW refresh token (the old one stops working). Returns
 * { token, refresh_token, expires_in }, 401 { code: "session_ended" } when the device must sign
 * in again, or 409 { code: "refresh_race" } when another request renewed it a moment ago.
 * Public by design (the caller's sign-in token has usually just expired); the refresh token is
 * the proof, and it is a 256-bit random value.
 */
export const POST = safe(async (req: NextRequest) => {
  if (overIpLimit(req, "refresh", 30)) return error("Too many requests. Please wait a moment and try again.", 429);
  let body: { refresh_token?: string };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  const { token, refresh_token, expires_in } = await refreshSession(String(body.refresh_token ?? ""));
  return json({ token, refresh_token, expires_in });
});
