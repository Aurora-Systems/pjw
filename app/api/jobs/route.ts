import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/ratelimit";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { notify } from "@/lib/notify";
import { isOurUploadUrl } from "@/lib/r2";
import { track } from "@/lib/analytics";
import { isTestUser, TEST_EMAIL_LIKE } from "@/lib/testAccounts";

/** Job alerts go to workers within this radius first; jobs with no pin fall back to the trade nationwide. */
const ALERT_RADIUS_KM = 40;
const ALERT_LIMIT = 40;

/** Great-circle distance (km) between provider pp.lat/lng and ($lat, $lng); NULL when either is missing. */
const DISTANCE_SQL = (latParam: string, lngParam: string) => `
  CASE WHEN ${latParam}::float8 IS NOT NULL AND pp.lat IS NOT NULL AND pp.lng IS NOT NULL THEN
    6371 * acos(least(1, greatest(-1,
      cos(radians(${latParam}::float8)) * cos(radians(pp.lat)) * cos(radians(pp.lng) - radians(${lngParam}::float8))
      + sin(radians(${latParam}::float8)) * sin(radians(pp.lat)))))
  END`;

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/jobs — the signed-in customer's posted jobs (with bid counts). */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);

  const jobs = await sql`
    SELECT j.*, COUNT(b.id)::int AS bid_count
    FROM jobs j LEFT JOIN bids b ON b.job_id = j.id
    WHERE j.customer_id = ${auth.sub}
    GROUP BY j.id
    ORDER BY j.created_at DESC
  `;
  return json({ jobs });
});

const jobSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().max(80).nullish(),
  description: z.string().trim().max(5000).nullish(),
  budget_min: z.number().finite().nonnegative().max(1_000_000).nullish(),
  budget_max: z.number().finite().nonnegative().max(1_000_000).nullish(),
  when_text: z.string().trim().max(200).nullish(),
  location: z.string().trim().max(200).nullish(),
  lat: z.number().finite().gte(-90).lte(90).nullish(),
  lng: z.number().finite().gte(-180).lte(180).nullish(),
  photos: z.array(z.string()).max(12).nullish(),
  // How many people this job needs. Mirrors the jobs_workers_needed_check DB constraint.
  workers_needed: z.number().int().min(1).max(20).nullish(),
});

/** POST /api/jobs — post a new job (open for bids). */
export const POST = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`job-post:${auth.sub}`, 15, 3600);

  const body = await parseBody(req, jobSchema);
  const photos = Array.isArray(body.photos) ? body.photos.filter(isOurUploadUrl).slice(0, 6) : null;

  const rows = await sql`
    INSERT INTO jobs (customer_id, title, category, description, budget_min, budget_max, when_text, location, lat, lng, photos, workers_needed)
    VALUES (${auth.sub}, ${body.title}, ${body.category ?? null}, ${body.description ?? null},
            ${body.budget_min ?? null}, ${body.budget_max ?? null}, ${body.when_text ?? null}, ${body.location ?? null},
            ${body.lat ?? null}, ${body.lng ?? null}, ${photos}, ${body.workers_needed ?? 1})
    RETURNING *
  `;
  const job = rows[0];

  // Liquidity loop: alert available workers in this trade, closest first.
  //  - EVERY available worker qualifies, whatever their balance. Alerting only funded workers meant
  //    new workers (who all start at $0) never saw demand, so they never had a reason to top up.
  //  - The trade matches the worker's main trade OR any service they list.
  //  - With a pin on the job, only workers within ALERT_RADIUS_KM (or with no location saved yet).
  let notified = 0;
  const posterIsTest = await isTestUser(auth.sub);
  if (job.category) {
    try {
      const cat = await sql`SELECT name FROM categories WHERE slug = ${job.category}`;
      const catName = String(cat[0]?.name ?? job.category);
      const providers = await sql.query(
        `SELECT pp.user_id, ${DISTANCE_SQL("$3", "$4")} AS km
         FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
         WHERE pp.available = true AND u.deleted_at IS NULL AND pp.user_id <> $1
           AND (pp.primary_category = $2
                OR EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id = pp.user_id AND s.category = $2))
           AND ($3::float8 IS NULL OR pp.lat IS NULL OR ${DISTANCE_SQL("$3", "$4")} <= $5)
           AND (COALESCE(u.email, '') LIKE $7) = $8
         ORDER BY km ASC NULLS LAST
         LIMIT $6`,
        [auth.sub, job.category, job.lat ?? null, job.lng ?? null, ALERT_RADIUS_KM, ALERT_LIMIT, TEST_EMAIL_LIKE, posterIsTest]
      );
      notified = providers.length;
      await Promise.all(
        providers.map((p) => {
          const km = p.km == null ? null : Number(p.km);
          const where = km == null ? "" : km < 1 ? " · under 1 km away" : ` · ${Math.round(km)} km away`;
          return notify(p.user_id, "jobs", `New ${catName} job${where}`, `"${job.title}". Open PocketJobs to make an offer.`, {
            entity: "open-job",
            id: job.id,
          });
        })
      );
    } catch (e) {
      console.error("[jobs] fan-out failed:", e);
    }
  }
  track(auth.sub, "job_posted", {
    job_id: job.id,
    category: job.category,
    has_budget: job.budget_min != null || job.budget_max != null,
    has_photo: Array.isArray(job.photos) && job.photos.length > 0,
    has_pin: job.lat != null,
    notified,
  });
  // `notified` lets the app say "We've alerted 18 cleaners" instead of a made-up number.
  return json({ job, notified }, { status: 201 });
});
