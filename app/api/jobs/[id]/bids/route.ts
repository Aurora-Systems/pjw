import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/ratelimit";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import { chargeWallet, getBalance, workEligibility, BOOST_BID_FEE } from "@/lib/wallet";
import { track } from "@/lib/analytics";
import { notify } from "@/lib/notify";
import { sameWorld } from "@/lib/testAccounts";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** POST /api/jobs/:id/bids — a provider submits a bid on a job. */
export const POST = safe(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`bid:${auth.sub}`, 60, 3600);
  if (auth.role !== "provider") return error("Only providers can make offers", 403);

  // Providers must be cleared to work (users.id_verified: automatic approval or an admin). A balance is only needed once their
  // free wins are used up. Checked explicitly so the provider gets the right reason to act on.
  const elig = await workEligibility(auth.sub);
  if (!elig.ok) track(auth.sub, "bid_blocked", { reason: elig.reason });
  if (elig.reason === "no_profile") return error("Finish setting up your provider profile first.", 403);
  if (elig.reason === "unverified") {
    return error("Your account is being checked before you can send offers. We will notify you as soon as you are approved.", 403);
  }
  if (elig.reason === "no_balance") {
    return error(`You've used all your free jobs. Top up your balance in Wallet to keep winning work. PocketJobs only takes its fee when you win.`, 402);
  }

  const { id } = await params;
  let body: { price?: number; start_text?: string; message?: string; boosted?: boolean };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  // Validate before any boost fee is taken. A missing, zero, negative or non-numeric price used to
  // reach the database (a raw SQL error) or show the client a "$0" / "$-5" offer.
  const price = Number(body.price);
  if (body.price == null || !Number.isFinite(price) || price <= 0 || price > 1_000_000) {
    return error("Enter your price as a number greater than $0.");
  }
  if (body.start_text != null && String(body.start_text).length > 200) {
    return error("Keep \"When can you start?\" under 200 characters.");
  }
  if (body.message != null && String(body.message).length > 2000) {
    return error("Your message is too long. Keep it under 2,000 characters.");
  }

  const job = await sql`SELECT id, status, customer_id, title FROM jobs WHERE id = ${id}`;
  if (job.length === 0) return error("Job not found", 404);
  if (job[0].status !== "open") return error("This job is no longer open for offers", 409);
  // Admin test accounts and real accounts never trade with each other (lib/testAccounts.ts).
  if (!(await sameWorld(auth.sub, String(job[0].customer_id)))) return error("Job not found", 404);
  // Someone who switched to provider mode could otherwise bid on (and hire themselves for) their own job.
  if (job[0].customer_id === auth.sub) return error("You can't make an offer on your own job.", 403);

  // Boosting a bid costs a fee from the wallet — but only the first time this bid
  // becomes boosted (re-submitting an already-boosted bid is free).
  const existing = await sql`SELECT boosted, status FROM bids WHERE job_id = ${id} AND provider_id = ${auth.sub}`;

  // A multi-hire job stays 'open' while it fills up, so "job is open" no longer implies "this
  // provider isn't hired yet". Without this guard, an already-hired provider could re-POST and the
  // upsert would rewrite the price on their ACCEPTED bid — diverging from the booking total and the
  // commission already charged at the old price.
  if (existing.length > 0 && existing[0].status !== "pending") {
    return error("You're already hired on this job — your offer can't be changed.", 409);
  }

  const wantsBoost = body.boosted === true;
  const alreadyBoosted = existing.length > 0 && existing[0].boosted === true;
  const needsCharge = wantsBoost && !alreadyBoosted;
  // Check the balance up front so a provider who can't afford the boost gets the error before
  // anything is saved (same behaviour as before)...
  if (needsCharge && (await getBalance(auth.sub)) < BOOST_BID_FEE) {
    return error(
      `Not enough wallet balance to boost this offer ($${BOOST_BID_FEE.toFixed(2)}). Send it without boost or top up.`,
      402
    );
  }

  // ...but only TAKE the fee once the offer is saved. Charging first meant a failed insert kept
  // the provider's $0.50 with no offer to show for it. A saved offer keeps an earlier boost.
  let rows = await sql`
    INSERT INTO bids (job_id, provider_id, price, start_text, message, boosted)
    VALUES (${id}, ${auth.sub}, ${price}, ${body.start_text ?? null}, ${body.message ?? null}, ${alreadyBoosted})
    ON CONFLICT (job_id, provider_id)
    DO UPDATE SET price = EXCLUDED.price, start_text = EXCLUDED.start_text,
                  message = EXCLUDED.message, boosted = EXCLUDED.boosted
      -- The client may have accepted it since the check above; an accepted offer never changes.
      WHERE bids.status = 'pending'
    RETURNING *
  `;
  if (rows.length === 0) return error("You're already hired on this job — your offer can't be changed.", 409);
  if (needsCharge) {
    const charge = await chargeWallet(auth.sub, BOOST_BID_FEE, "boost", "Boosted offer");
    if (charge.ok) {
      rows = await sql`UPDATE bids SET boosted = true WHERE id = ${rows[0].id} RETURNING *`;
    } else {
      // The balance changed between the check and the charge: the offer stands, unboosted.
      return json({ bid: rows[0], boost_failed: true }, { status: 201 });
    }
  }

  // Tell the customer about a NEW bid (not a re-submit) so they come look.
  if (existing.length === 0) {
    await notify(
      job[0].customer_id,
      "jobs",
      "New offer on your job",
      `You received a $${price.toFixed(2)} offer on "${job[0].title}".`,
      { entity: "job", id }
    );
  }
  track(auth.sub, "bid_sent", { job_id: id, price, boosted: rows[0].boosted === true, first_offer_on_job: existing.length === 0 });
  return json({ bid: rows[0] }, { status: 201 });
});
