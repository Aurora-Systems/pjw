import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { json, error, preflight, safe } from "@/lib/http";
import { publicArea } from "@/lib/publicJob";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/jobs/:id — job detail with its bids (provider info joined). */
export const GET = safe(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params;
  // Optional auth. Released app builds call this without a token, so it can't be required yet,
  // but a caller who isn't signed in no longer gets the client's street address or GPS point.
  const auth = await getAuth(req);

  const jobs = await sql`
    SELECT j.*, u.full_name AS customer_name, u.avatar_url AS customer_avatar_url,
           u.client_rating, u.client_reviews_count
    FROM jobs j JOIN users u ON u.id = j.customer_id
    WHERE j.id = ${id}
  `;
  if (jobs.length === 0) return error("Job not found", 404);

  const bids = await sql`
    SELECT b.id, b.price, b.start_text, b.message, b.boosted, b.status, b.created_at,
           u.id AS provider_id, u.full_name AS provider_name, u.avatar_url,
           pp.rating, pp.reviews_count, pp.is_pro, pp.is_top_rated,
           (u.didit_status ILIKE 'approved') AS didit_verified
    FROM bids b
    JOIN users u ON u.id = b.provider_id
    LEFT JOIN provider_profiles pp ON pp.user_id = u.id
    WHERE b.job_id = ${id}
    -- A boost is sold as "appears at top for 1 hour", so it only lifts the offer for that hour.
    ORDER BY (b.boosted AND b.created_at > now() - interval '1 hour') DESC, b.created_at ASC
  `;
  const job = { ...jobs[0] };
  const isOwner = !!auth && auth.sub === job.customer_id;
  if (!auth) {
    // Anonymous: the town only, never the street or the pin (same rule as the public /j/ page).
    job.location = publicArea(job.location as string | null);
    job.lat = null;
    job.lng = null;
    // ...and not who posted it: a first name only, as on the public /j/ page's rules.
    job.customer_id = null;
    job.customer_avatar_url = null;
    job.customer_name = String(job.customer_name ?? "").trim().split(/\s+/)[0] || null;
  } else if (!isOwner) {
    // Signed-in providers keep the address text they already see in the feed, but only a ~1 km
    // pin. The hired provider gets the exact point on the booking page.
    if (job.lat != null) job.lat = Math.round(Number(job.lat) * 100) / 100;
    if (job.lng != null) job.lng = Math.round(Number(job.lng) * 100) / 100;
  }
  // Offers are private to the job's owner. Everyone else sees the count and prices (workers use
  // them to price fairly) but not what other workers wrote, and only their own offer in full.
  // Someone not signed in doesn't see who made the offers either.
  const visibleBids = isOwner
    ? bids
    : bids.map((b) =>
        auth && b.provider_id === auth.sub
          ? b
          : auth
            ? { ...b, message: null }
            : { ...b, message: null, provider_id: null, provider_name: null, avatar_url: null }
      );
  return json({ job, bids: visibleBids });
});

/** PATCH /api/jobs/:id — the poster cancels their job (only while it's still open). */
export const PATCH = safe(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`job-update:${auth.sub}`, 40, 3600);
  const { id } = await params;

  let body: { status?: string };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  if (body.status !== "cancelled") {
    return error("Only cancellation is supported here.");
  }

  // Owner-only, and only a job with NOBODY hired can be cancelled here.
  //
  // `status = 'open'` alone is no longer enough: a multi-hire job stays 'open' while it is
  // partially staffed, so without the hired_count guard a customer could cancel a job on which
  // providers already hold confirmed bookings and have each paid the 10% commission. Once anyone
  // is hired, cancellation goes through the individual bookings (which refund the commission).
  const updated = await sql`
    UPDATE jobs SET status = 'cancelled'
    WHERE id = ${id} AND customer_id = ${auth.sub} AND status = 'open' AND hired_count = 0
    RETURNING *
  `;
  if (updated.length === 0) {
    return error(
      "This job can't be cancelled here — it's already closed, not yours, or someone is hired on it. Cancel the individual bookings instead.",
      409
    );
  }
  return json({ job: updated[0] });
});
