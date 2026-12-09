import type { NextRequest } from "next/server";
import { getAuth, revokeSession } from "@/lib/auth";
import { json, preflight, safe, overIpLimit } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/auth/logout — body { refresh_token? }. Ends this device's session on the server, so
 * its refresh token can't be used again even if it was copied. Always answers { ok: true } (the
 * app clears its own copy either way). Legacy 30-day tokens have no server session; they simply
 * expire, or end with "sign out everywhere".
 */
export const POST = safe(async (req: NextRequest) => {
  if (overIpLimit(req, "logout", 30)) return json({ ok: true });
  let body: { refresh_token?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* no body is fine */
  }
  const auth = await getAuth(req);
  if (auth?.sid) await revokeSession({ sid: auth.sid, userId: auth.sub });
  if (body.refresh_token) await revokeSession({ refreshToken: String(body.refresh_token) });
  return json({ ok: true });
});
