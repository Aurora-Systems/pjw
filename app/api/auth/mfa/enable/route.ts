import type { NextRequest } from "next/server";
import { requireAuth, issueSession } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { finishSetup } from "@/lib/adminMfa";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/auth/mfa/enable — admins: body { code } from the authenticator app. Switches the
 * check on and returns { token, refresh_token?, recovery_codes }: a fresh, already-checked
 * session (every older session is signed out) and ten one-time recovery codes to keep safe.
 */
export const POST = safe(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  // 10 code checks per 10 minutes and 30 a day per admin (each wrong one also alerts): with 3 valid
  // codes at any moment out of a million, a year of non-stop guessing has about a 3% chance.
  await rateLimit(`auth-mfa:${auth.sub}`, 10, 600);
  await rateLimit(`auth-mfa-day:${auth.sub}`, 30, 86400);
  let body: { code?: string };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  const { recovery_codes } = await finishSetup(auth, String(body.code ?? ""));
  const session = await issueSession(req, { id: auth.sub, role: auth.role, full_name: auth.name }, { mfa: true });
  return json({ ...session, recovery_codes });
});
