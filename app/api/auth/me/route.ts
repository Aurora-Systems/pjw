import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { mfaStatus } from "@/lib/adminMfa";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);

  const rows = await sql`
    SELECT u.id, u.phone, u.email, u.full_name, u.role, u.account_type, u.avatar_url, u.city,
           u.id_verified, u.phone_verified, u.client_rating, u.client_reviews_count,
           COALESCE(p.onboarded, false) AS provider_onboarded,
           -- The provider_profiles row (and its balance) survives a switch to client mode, so the
           -- wallet stays reachable in both modes. Role alone can't tell us that.
           (p.user_id IS NOT NULL) AS has_wallet
    FROM users u
    LEFT JOIN provider_profiles p ON p.user_id = u.id
    WHERE u.id = ${auth.sub}
  `;
  if (rows.length === 0) return error("User not found", 404);
  // Admins: whether the authenticator code check is set up / needed / done (drives the console gate).
  const admin_mfa = await mfaStatus(auth);
  return json({ user: admin_mfa ? { ...rows[0], admin_mfa } : rows[0] });
});
