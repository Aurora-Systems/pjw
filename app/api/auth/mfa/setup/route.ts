import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { startSetup } from "@/lib/adminMfa";
import { json, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** POST /api/auth/mfa/setup — admins: start authenticator setup. Returns { secret, otpauth_url, qr_svg }. */
export const POST = safe(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  await rateLimit(`auth-mfa-setup:${auth.sub}`, 10, 3600);
  return json(await startSetup(auth));
});
