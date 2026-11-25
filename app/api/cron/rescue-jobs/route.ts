import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { json, error, safe } from "@/lib/http";
import { notify } from "@/lib/notify";

export const runtime = "nodejs";

/**
 * GET/POST /api/cron/rescue-jobs — stop jobs with no offers from dying in silence.
 *
 *  Stage 1 (open 30+ min, 0 offers): alert up to 60 more workers in the trade nationwide (the
 *    post-time alert only reached workers within 40 km), and tell the client we widened the search.
 *  Stage 2 (open 2+ hours, still 0 offers): tell the client they can book a worker directly
 *    from Search instead of waiting.
 *
 * Each stage runs once per job: the client notification it sends doubles as the marker
 * (notifications.data.kind = 'rescue1' / 'rescue2'), so no schema change is needed and
 * running this more often never double-sends.
 *
 * Protect with CRON_SECRET (header `x-cron-secret`), same as cron/reconcile-payments. Schedule it
 * every 15 minutes (Netlify scheduled function / cron-job.org / GitHub Action).
 */
async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return error("CRON_SECRET is not configured", 503);
  const provided = req.headers.get("x-cron-secret") || req.nextUrl.searchParams.get("key");
  if (provided !== secret) return error("Forbidden", 403);

  const stage = async (kind: "rescue1" | "rescue2", minAge: string) =>
    sql`
      SELECT j.id, j.title, j.category, j.customer_id, COALESCE(c.name, j.category) AS cat_name
      FROM jobs j
      LEFT JOIN categories c ON c.slug = j.category
      WHERE j.status = 'open'
        AND j.created_at < now() - ${minAge}::interval
        AND j.created_at > now() - interval '3 days'
        AND NOT EXISTS (SELECT 1 FROM bids b WHERE b.job_id = j.id)
        AND NOT EXISTS (
          SELECT 1 FROM notifications n
          WHERE n.user_id = j.customer_id AND n.data->>'id' = j.id::text AND n.data->>'kind' = ${kind}
        )
      ORDER BY j.created_at ASC
      LIMIT 50
    `;

  let widened = 0;
  let alerted = 0;
  for (const j of await stage("rescue1", "30 minutes")) {
    if (j.category) {
      const providers = await sql`
        SELECT pp.user_id FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
        WHERE pp.available = true AND pp.balance > 0 AND u.deleted_at IS NULL AND pp.user_id <> ${j.customer_id}
          AND (pp.primary_category = ${j.category}
               OR EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id = pp.user_id AND s.category = ${j.category}))
          AND NOT EXISTS (
            SELECT 1 FROM notifications n
            WHERE n.user_id = pp.user_id AND n.data->>'id' = ${j.id}::text AND n.data->>'entity' = 'open-job'
          )
        ORDER BY random()
        LIMIT 60
      `;
      await Promise.all(
        providers.map((p) =>
          notify(p.user_id, "jobs", `${j.cat_name} job still needs someone`, `"${j.title}" has no offers yet. Be the first.`, {
            entity: "open-job",
            id: j.id,
          })
        )
      );
      alerted += providers.length;
    }
    await notify(
      j.customer_id,
      "jobs",
      "We've widened the search for your job",
      `No offers on "${j.title}" yet, so we've told more ${j.cat_name ?? ""} workers about it. Sharing it on WhatsApp also helps.`,
      { entity: "job", id: j.id, kind: "rescue1" }
    );
    widened++;
  }

  let nudged = 0;
  for (const j of await stage("rescue2", "2 hours")) {
    await notify(
      j.customer_id,
      "jobs",
      "Still no offers? Book someone directly",
      `Open Search to see top-rated ${j.cat_name ?? ""} workers and book one now, or keep waiting for offers on "${j.title}".`,
      { entity: "job", id: j.id, kind: "rescue2" }
    );
    nudged++;
  }

  return json({ ok: true, widened, alerted, nudged });
}

export const GET = safe(run);
export const POST = safe(run);
