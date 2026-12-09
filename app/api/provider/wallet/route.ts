import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import { TOPUP_PACKAGES, COMMISSION_RATE, freeWinsTotal, workEligibility } from "@/lib/wallet";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/provider/wallet — the wallet balance, top-up packages, the commission
 * rate, and recent wallet transactions (top-ups + commissions). Replaces the old
 * earnings/payout view (there are no payouts in this model).
 *
 * Gated on OWNING A PROVIDER PROFILE rather than on the current role. Switching to
 * client mode keeps the provider_profiles row (see /api/account/become-customer), so a
 * user who has ever been a provider still has a real balance — hiding their wallet just
 * because they are currently acting as a client loses money they have already topped up.
 */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  const profile = await sql`SELECT 1 FROM provider_profiles WHERE user_id = ${auth.sub}`;
  if (profile.length === 0) return error("No wallet on this account", 403);

  const elig = await workEligibility(auth.sub);
  const balance = elig.balance;
  const transactions = await sql`
    SELECT id, type, amount, balance_after, description, created_at
    FROM wallet_transactions
    WHERE provider_id = ${auth.sub}
    ORDER BY created_at DESC
    LIMIT 50
  `;
  const stats = await sql`
    SELECT
      COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_jobs,
      COALESCE(SUM(total) FILTER (WHERE status = 'completed'), 0)::numeric AS completed_value
    FROM bookings WHERE provider_id = ${auth.sub}
  `;

  return json({
    balance,
    can_take_work: elig.ok,
    // Why the provider can't send offers right now (null when they can): "unverified" | "no_balance".
    work_block: elig.reason,
    verified: elig.verified,
    free_wins: await freeWinsTotal(auth.sub),
    free_wins_left: elig.free_wins_left,
    commission_rate: COMMISSION_RATE,
    packages: TOPUP_PACKAGES,
    transactions,
    completed_jobs: stats[0].completed_jobs,
    completed_value: stats[0].completed_value,
  });
});
