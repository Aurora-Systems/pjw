import type { NextRequest } from "next/server";
import { requireAuth, reissueToken, markSessionMfa } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { checkCode } from "@/lib/adminMfa";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/auth/mfa/verify — admins: body { code } (6 digits from the app, or a recovery code).
 * Returns { token, recovery_left? }: a sign-in token that carries admin powers for 12 hours.
 * 10 tries per 10 minutes and 30 a day; refused outright if the limit can't be checked.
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
  const result = await checkCode(auth, String(body.code ?? ""));
  if (auth.sid) await markSessionMfa(auth.sid);
  const session = await reissueToken(auth, { mfa: true });
  return json({ ...session, ...(result.usedRecovery ? { recovery_left: result.recoveryLeft } : {}) });
});
