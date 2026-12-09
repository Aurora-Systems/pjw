import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** Below this many hires in a trade, a "typical price" would be noise, so none is shown. */
const MIN_SAMPLE = 5;

/**
 * GET /api/price-guide?category=<slug> — what people actually pay for this kind of job, from the
 * agreed price on real hires over the last year (cancelled bookings excluded). Public: clients see
 * it while posting, before they have an account.
 *
 * Returns { guide: { low, typical, high, sample } } (25th / 50th / 75th percentile, whole dollars),
 * or { guide: null } when there aren't enough hires yet. Not knowing what to pay was a main reason
 * clients abandoned the post form.
 */
export const GET = safe(async (req: NextRequest) => {
  const category = req.nextUrl.searchParams.get("category")?.trim();
  if (!category) return error("category is required");

  const rows = await sql`
    SELECT COUNT(*)::int AS n,
           percentile_cont(0.25) WITHIN GROUP (ORDER BY b.total) AS p25,
           percentile_cont(0.5)  WITHIN GROUP (ORDER BY b.total) AS p50,
           percentile_cont(0.75) WITHIN GROUP (ORDER BY b.total) AS p75
    FROM bookings b JOIN jobs j ON j.id = b.job_id
    WHERE j.category = ${category}
      AND b.status <> 'cancelled'
      AND b.total IS NOT NULL AND b.total > 0
      AND b.created_at > now() - interval '365 days'
  `;
  const r = rows[0];
  // A year of hires barely moves in an hour, so the CDN answers repeats (cache key includes ?category).
  if (!r || Number(r.n) < MIN_SAMPLE) return json({ guide: null }, { edgeCacheSeconds: 3600 });
  return json({
    guide: {
      low: Math.round(Number(r.p25)),
      typical: Math.round(Number(r.p50)),
      high: Math.round(Number(r.p75)),
      sample: Number(r.n),
    },
  }, { edgeCacheSeconds: 3600 });
});
