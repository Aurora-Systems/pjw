import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { json, error, safe } from "@/lib/http";
import { notify } from "@/lib/notify";
import { FREE_WINS } from "@/lib/wallet";

export const runtime = "nodejs";

/**
 * GET/POST /api/cron/engagement — small, useful nudges through the day that bring people back.
 * Run it EVERY HOUR (Netlify scheduled function / cron-job.org / GitHub Action) with the header
 * `x-cron-secret: <CRON_SECRET>`. Each run decides what is due; running it more often never
 * double-sends.
 *
 * Rules that protect people from spam (and stop them switching notifications off):
 *  - Quiet hours: nothing before 07:00 or after 19:59 Harare time.
 *  - At most MAX_NUDGES_PER_DAY nudges per person per 24 h, and at least NUDGE_GAP_HOURS apart.
 *    (Transactional notifications — offers, messages, bookings — are never limited by this.)
 *  - Every nudge has its own repeat window (e.g. a review reminder is sent once per booking).
 *  - Per-user notification preferences are respected by notify() (muted types are skipped).
 *
 * Every nudge is stored with data.nudge = '<kind>', which is how the caps and repeat windows work.
 *
 * Nudges:
 *  offers_waiting   client  any hour     "You have 3 offers on 'Clean my house'"
 *  review_reminder  client  any hour     completed 2–72 h ago and not reviewed (once per booking)
 *  confirm_payment  worker  any hour     completed 2 h+ ago, payment not confirmed (once per booking)
 *  jobs_digest      worker  08:00, 13:00 new jobs in their trade near them in the last 12 h
 *  verify_id        worker  10:00        onboarded but not ID-verified (every 3 days)
 *  first_post       client  18:00        signed up 1–7 days ago, never posted (every 2 days)
 *  come_back        client  Sat 09:00, Wed 17:00   no activity for 14 days (every 6 days)
 */

const TZ_OFFSET_HOURS = 2; // Harare is UTC+2 all year (no daylight saving)
const MAX_NUDGES_PER_DAY = 3;
const NUDGE_GAP_HOURS = 3;
const NEAR_KM = 40;
const BATCH = 500;

/** SQL fragment (for the user id column `col`): this person may receive another nudge now. */
const capOk = (col: string) => `
  (SELECT COUNT(*) FROM notifications n
     WHERE n.user_id = ${col} AND n.data ? 'nudge' AND n.created_at > now() - interval '24 hours') < ${MAX_NUDGES_PER_DAY}
  AND NOT EXISTS (SELECT 1 FROM notifications n
     WHERE n.user_id = ${col} AND n.data ? 'nudge' AND n.created_at > now() - interval '${NUDGE_GAP_HOURS} hours')`;

/** SQL fragment: no `kind` nudge for this user (optionally about this entity id) within `window`. */
const notRecently = (col: string, kind: string, window: string, idExpr?: string) => `
  NOT EXISTS (SELECT 1 FROM notifications n
     WHERE n.user_id = ${col} AND n.data->>'nudge' = '${kind}'
       ${idExpr ? `AND n.data->>'id' = (${idExpr})::text` : ""}
       AND n.created_at > now() - interval '${window}')`;

type Row = Record<string, unknown>;

/** Run one campaign query; a failure is logged and skips only that campaign, never the whole run. */
async function q(text: string): Promise<Row[]> {
  try {
    return (await sql.query(text)) as Row[];
  } catch (e) {
    console.error('[engagement] campaign query failed:', e instanceof Error ? e.message : e, text.slice(0, 120));
    return [];
  }
}

async function send(rows: Row[], build: (r: Row) => [string, string, string, Record<string, unknown>]) {
  // One nudge per person per run, even if several campaigns picked them.
  let sent = 0;
  for (const r of rows) {
    const uid = String(r.user_id);
    if (sentThisRun.has(uid)) continue;
    sentThisRun.add(uid);
    const [type, title, body, data] = build(r);
    await notify(uid, type, title, body, data);
    sent++;
  }
  return sent;
}
let sentThisRun = new Set<string>();

async function run(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return error("CRON_SECRET is not configured", 503);
  const provided = req.headers.get("x-cron-secret") || req.nextUrl.searchParams.get("key");
  if (provided !== secret) return error("Forbidden", 403);

  const now = new Date();
  const hour = (now.getUTCHours() + TZ_OFFSET_HOURS) % 24;
  const localDay = new Date(now.getTime() + TZ_OFFSET_HOURS * 3600000).getUTCDay(); // 0 = Sunday
  if (hour < 7 || hour >= 20) return json({ ok: true, skipped: "quiet hours", hour });

  sentThisRun = new Set();
  const result: Record<string, number> = {};

  // ── Client: offers waiting on an open job ───────────────────────────────────
  {
    const rows = await q(
      `SELECT j.customer_id AS user_id, j.id, j.title, COUNT(b.id)::int AS offers, MIN(b.price) AS lowest
       FROM jobs j JOIN bids b ON b.job_id = j.id AND b.status = 'pending'
       JOIN users u ON u.id = j.customer_id
       WHERE j.status = 'open' AND j.hired_count = 0 AND u.deleted_at IS NULL
         AND j.created_at > now() - interval '7 days'
       GROUP BY j.id
       HAVING MAX(b.created_at) < now() - interval '1 hour'
         AND ${capOk("j.customer_id")}
         AND ${notRecently("j.customer_id", "offers_waiting", "20 hours", "j.id")}
       ORDER BY MAX(b.created_at) DESC
       LIMIT ${BATCH}`
    );
    result.offers_waiting = await send(rows, (r) => [
      "jobs",
      `${r.offers} ${Number(r.offers) === 1 ? "offer" : "offers"} waiting on "${r.title}"`,
      `Prices from $${Number(r.lowest).toFixed(0)}. Compare them and hire today. Workers move on if they don't hear back.`,
      { entity: "job", id: r.id, nudge: "offers_waiting" },
    ]);
  }

  // ── Client: rate a completed job ────────────────────────────────────────────
  {
    const rows = await q(
      `SELECT b.customer_id AS user_id, b.id, pr.full_name AS worker, COALESCE(c.name, b.service) AS what
       FROM bookings b JOIN users pr ON pr.id = b.provider_id JOIN users cu ON cu.id = b.customer_id
       LEFT JOIN jobs j ON j.id = b.job_id LEFT JOIN categories c ON c.slug = j.category
       WHERE b.status = 'completed' AND cu.deleted_at IS NULL
         AND b.completed_at BETWEEN now() - interval '72 hours' AND now() - interval '2 hours'
         AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id = b.id AND r.reviewer_id = b.customer_id)
         AND ${capOk("b.customer_id")}
         AND ${notRecently("b.customer_id", "review_reminder", "30 days", "b.id")}
       LIMIT ${BATCH}`
    );
    result.review_reminder = await send(rows, (r) => [
      "reviews",
      `How did ${String(r.worker ?? "your worker").split(" ")[0]} do?`,
      `Rate your ${String(r.what ?? "job").toLowerCase()} job. It takes 10 seconds and helps your neighbours hire well.`,
      { entity: "booking", id: r.id, nudge: "review_reminder" },
    ]);
  }

  // ── Worker: confirm you were paid ───────────────────────────────────────────
  {
    const rows = await q(
      `SELECT b.provider_id AS user_id, b.id, b.service, cu.full_name AS client
       FROM bookings b JOIN users cu ON cu.id = b.customer_id JOIN users pr ON pr.id = b.provider_id
       WHERE b.status = 'completed' AND COALESCE(b.payment_status, 'unpaid') <> 'paid' AND pr.deleted_at IS NULL
         AND b.completed_at BETWEEN now() - interval '7 days' AND now() - interval '2 hours'
         AND ${capOk("b.provider_id")}
         AND ${notRecently("b.provider_id", "confirm_payment", "30 days", "b.id")}
       LIMIT ${BATCH}`
    );
    result.confirm_payment = await send(rows, (r) => [
      "payments",
      `Did ${String(r.client ?? "your client").split(" ")[0]} pay you?`,
      `Confirm payment for "${r.service ?? "your job"}" so the job closes and your review can go up.`,
      { entity: "booking", id: r.id, nudge: "confirm_payment" },
    ]);
  }

  // ── Worker: new jobs near you (morning + lunchtime) ─────────────────────────
  if (hour === 8 || hour === 13) {
    const rows = await q(
      `SELECT pp.user_id, pp.balance, COALESCE(c.name, pp.primary_category) AS trade, COUNT(DISTINCT j.id)::int AS n,
              (SELECT COUNT(*) FROM bookings bk WHERE bk.provider_id = pp.user_id AND bk.status <> 'cancelled')::int AS wins
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       LEFT JOIN categories c ON c.slug = pp.primary_category
       JOIN jobs j ON j.status = 'open' AND j.customer_id <> pp.user_id
         AND j.created_at > now() - interval '12 hours'
         AND (j.category = pp.primary_category
              OR EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id = pp.user_id AND s.category = j.category))
         AND (j.lat IS NULL OR pp.lat IS NULL OR
              6371 * acos(least(1, greatest(-1, cos(radians(pp.lat)) * cos(radians(j.lat)) * cos(radians(j.lng) - radians(pp.lng))
                + sin(radians(pp.lat)) * sin(radians(j.lat))))) <= ${NEAR_KM})
         AND NOT EXISTS (SELECT 1 FROM bids b WHERE b.job_id = j.id AND b.provider_id = pp.user_id)
       WHERE pp.available = true AND u.role = 'provider' AND u.deleted_at IS NULL
         AND ${capOk("pp.user_id")}
         AND ${notRecently("pp.user_id", "jobs_digest", "4 hours")}
       GROUP BY pp.user_id, pp.balance, c.name, pp.primary_category
       LIMIT ${BATCH}`
    );
    result.jobs_digest = await send(rows, (r) => {
      const n = Number(r.n);
      const trade = r.trade ? `${r.trade} ` : "";
      // Offers are free; a balance is needed only after the first FREE_WINS jobs (lib/wallet.ts).
      const freeLeft = Math.max(0, FREE_WINS - Number(r.wins ?? 0));
      const canBid = Number(r.balance) > 0 || freeLeft > 0;
      return [
        "jobs",
        `${n} new ${trade}${n === 1 ? "job" : "jobs"} near you`,
        !canBid
          ? "Top up your wallet to keep winning work. The first good offer often wins the job."
          : freeLeft > 0
            ? `Send an offer now, it's free. Your next ${freeLeft === 1 ? "job has" : `${freeLeft} jobs have`} no PocketJobs fee.`
            : "Send an offer now. The first good offer often wins the job.",
        { entity: canBid ? "jobs-feed" : "wallet", nudge: "jobs_digest" },
      ];
    });
  }

  // ── Worker: finish ID verification ─────────────────────────────────────────
  if (hour === 10) {
    const rows = await q(
      `SELECT pp.user_id FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
       WHERE u.role = 'provider' AND u.deleted_at IS NULL AND COALESCE(pp.onboarded, true)
         AND NOT (COALESCE(u.didit_status, '') ILIKE 'approved') AND NOT COALESCE(u.id_verified, false)
         AND u.created_at < now() - interval '1 day'
         AND ${capOk("pp.user_id")}
         AND ${notRecently("pp.user_id", "verify_id", "3 days")}
       LIMIT ${BATCH}`
    );
    result.verify_id = await send(rows, () => [
      "system",
      "Verify your ID to start getting hired",
      "Clients only hire verified workers for jobs in their homes. It takes about 3 minutes.",
      { entity: "verify", nudge: "verify_id" },
    ]);
  }

  // ── Client: signed up but never posted ──────────────────────────────────────
  if (hour === 18) {
    const rows = await q(
      `SELECT u.id AS user_id FROM users u
       WHERE u.role = 'customer' AND u.deleted_at IS NULL
         AND u.created_at BETWEEN now() - interval '7 days' AND now() - interval '1 day'
         AND NOT EXISTS (SELECT 1 FROM jobs j WHERE j.customer_id = u.id)
         AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = u.id)
         AND ${capOk("u.id")}
         AND ${notRecently("u.id", "first_post", "2 days")}
       LIMIT ${BATCH}`
    );
    result.first_post = await send(rows, () => [
      "system",
      "Need something done this week?",
      "Post it free in under a minute. Cleaners, gardeners, plumbers and more send you their price.",
      { entity: "post", nudge: "first_post" },
    ]);
  }

  // ── Client: come back (Saturday morning, Wednesday afternoon) ───────────────
  if ((localDay === 6 && hour === 9) || (localDay === 3 && hour === 17)) {
    const rows = await q(
      `SELECT u.id AS user_id FROM users u
       WHERE u.role = 'customer' AND u.deleted_at IS NULL AND u.created_at < now() - interval '14 days'
         AND NOT EXISTS (SELECT 1 FROM jobs j WHERE j.customer_id = u.id AND j.created_at > now() - interval '14 days')
         AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = u.id AND b.created_at > now() - interval '14 days')
         AND ${capOk("u.id")}
         AND ${notRecently("u.id", "come_back", "6 days")}
       LIMIT ${BATCH}`
    );
    const weekend = localDay === 6;
    result.come_back = await send(rows, () => [
      "system",
      weekend ? "Weekend jobs sorted" : "Get it done before the weekend",
      weekend
        ? "Gardeners, cleaners and handymen near you are taking jobs today. Post yours free."
        : "Post a job now and have a worker lined up for the weekend. It's free.",
      { entity: "post", nudge: "come_back" },
    ]);
  }

  return json({ ok: true, hour, ...result });
}

export const GET = safe(run);
export const POST = safe(run);
