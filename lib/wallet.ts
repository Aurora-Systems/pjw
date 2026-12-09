import { sql } from "@/lib/db";
import { notify } from "@/lib/notify";
import { track } from "@/lib/analytics";
import { giftFreeWins } from "@/lib/festiveGift";

/**
 * Provider prepaid-wallet model.
 *
 * Providers top up a balance (which is PocketJobs revenue — there are no payouts).
 * When a provider takes a job, we deduct a 10% commission from the balance. A
 * provider must have a balance > 0 to take new work; the balance may go to zero or
 * negative after a commission, after which they must top up again.
 */

export const COMMISSION_RATE = 0.1; // 10%

/** Fixed top-up packages (USD). The amount is validated server-side against this list. */
export const TOPUP_PACKAGES = [5, 10, 20, 50];

/**
 * New providers get their first FREE_WINS jobs with no commission, and never need a balance to
 * send offers or win those jobs. Asking a worker to prepay before they had ever won anything was
 * the main reason new providers never sent a first offer. A "win" is any booking that was not
 * cancelled, so a cancelled job hands its free slot back.
 */
export const FREE_WINS = 3;

/** Fee (USD) to boost a single bid to the top of a job's responses. */
export const BOOST_BID_FEE = 0.5;

/** Profile visibility boost plans (USD), charged from the wallet. Prices match the app UI. */
export const BOOST_PLANS: Record<string, { hours: number; pro?: boolean; price: number }> = {
  boost: { hours: 24, price: 1.99 },
  spotlight: { hours: 24 * 7, price: 4.99 },
  verified_pro: { hours: 24 * 30, pro: true, price: 9.99 },
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function getBalance(providerId: string): Promise<number> {
  const r = await sql`SELECT balance FROM provider_profiles WHERE user_id = ${providerId}`;
  return r.length ? Number(r[0].balance) : 0;
}

/** How many commission-free wins the provider gets in all: FREE_WINS plus any from Christmas presents. */
export async function freeWinsTotal(providerId: string): Promise<number> {
  return FREE_WINS + (await giftFreeWins(providerId));
}

/** How many commission-free wins the provider has left (bookings that weren't cancelled count). */
export async function freeWinsLeft(providerId: string, excludeBookingId?: string | null): Promise<number> {
  const total = await freeWinsTotal(providerId);
  const rows = await sql`
    SELECT COUNT(*)::int AS n FROM bookings
    WHERE provider_id = ${providerId} AND status <> 'cancelled'
      AND (${excludeBookingId ?? null}::uuid IS NULL OR id <> ${excludeBookingId ?? null}::uuid)
  `;
  return Math.max(0, total - Number(rows[0]?.n ?? 0));
}

export type WorkBlock = "no_profile" | "unverified" | "no_balance";

/**
 * Whether the provider may send offers / be hired, and why not. Because jobs are in-person,
 * cash, and often in people's homes, ID verification is always required. A balance is only
 * required once the free wins are used up.
 */
export async function workEligibility(providerId: string): Promise<{
  ok: boolean;
  reason: WorkBlock | null;
  verified: boolean;
  balance: number;
  free_wins_left: number;
}> {
  const rows = await sql`
    SELECT pp.balance, u.id_verified
    FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
    WHERE pp.user_id = ${providerId}
  `;
  if (rows.length === 0) return { ok: false, reason: "no_profile", verified: false, balance: 0, free_wins_left: 0 };
  const verified = rows[0].id_verified === true;
  const balance = Number(rows[0].balance);
  const free = await freeWinsLeft(providerId);
  const reason: WorkBlock | null = !verified ? "unverified" : balance > 0 || free > 0 ? null : "no_balance";
  return { ok: reason === null, reason, verified, balance, free_wins_left: free };
}

/** True if the provider can take new work (see workEligibility). */
export async function canTakeWork(providerId: string): Promise<boolean> {
  return (await workEligibility(providerId)).ok;
}

/**
 * Charge the commission for a new booking, or record it as one of the provider's free wins.
 * A free win writes a $0 'commission' ledger row so the provider sees it in their activity and the
 * per-booking idempotency (and any later refund) behaves exactly as for a paid one.
 */
export async function chargeCommissionOrFree(
  providerId: string,
  bookingId: string,
  jobTotal: number | null | undefined,
  label: string
): Promise<{ free: boolean; balance: number }> {
  const left = await freeWinsLeft(providerId, bookingId);
  if (left > 0) {
    const total = await freeWinsTotal(providerId);
    const used = total - left + 1;
    try {
      await sql`
        INSERT INTO wallet_transactions (provider_id, type, amount, balance_after, booking_id, description)
        SELECT ${providerId}, 'commission', 0, pp.balance, ${bookingId}, ${`Free job ${used} of ${total}, no fee — ${label}`}
        FROM provider_profiles pp WHERE pp.user_id = ${providerId}
        ON CONFLICT (booking_id, type) WHERE booking_id IS NOT NULL DO NOTHING
      `;
    } catch (e) {
      // Databases with the wallet_tx_amount_nonzero rule refuse a $0 ledger line. The free job
      // is counted from bookings, not from this line, so skip the line rather than failing the
      // whole hire (which used to roll the booking back for every provider with free jobs left).
      if ((e as { code?: string })?.code !== "23514") throw e;
    }
    return { free: true, balance: await getBalance(providerId) };
  }
  return { free: false, balance: await deductCommission(providerId, bookingId, jobTotal, `Commission — ${label}`) };
}

/** Commission charged for a job of the given value (10%, rounded to cents). */
export function commissionFor(jobTotal: number | null | undefined): number {
  return round2(Number(jobTotal ?? 0) * COMMISSION_RATE);
}

/**
 * Deduct the 10% commission for taking a job. Records a ledger entry and returns the
 * new balance. The balance is allowed to go negative (the provider tops up to continue).
 */
export async function deductCommission(
  providerId: string,
  bookingId: string | null,
  jobTotal: number | null | undefined,
  description = "10% platform commission"
): Promise<number> {
  const commission = commissionFor(jobTotal);
  if (commission <= 0) return getBalance(providerId);

  // Idempotent per booking: the unique (booking_id, type) index means a given booking can
  // only ever be charged commission once, so a client/booking retry can't double-charge.
  // The balance is decremented ONLY if the ledger row was newly inserted (CTE), so the
  // ledger and the balance can never disagree.
  if (bookingId) {
    const rows = await sql`
      WITH ins AS (
        INSERT INTO wallet_transactions (provider_id, type, amount, balance_after, booking_id, description)
        VALUES (${providerId}, 'commission', ${-commission}, 0, ${bookingId}, ${description})
        ON CONFLICT (booking_id, type) WHERE booking_id IS NOT NULL DO NOTHING
        RETURNING id
      )
      UPDATE provider_profiles SET balance = balance - ${commission}
      WHERE user_id = ${providerId} AND EXISTS (SELECT 1 FROM ins)
      RETURNING balance
    `;
    if (rows.length === 0) {
      // Either already charged (idempotent no-op) or the provider row is missing.
      const exists = await sql`SELECT 1 FROM provider_profiles WHERE user_id = ${providerId}`;
      if (exists.length === 0) throw new Error(`Cannot charge commission: no provider profile for ${providerId}`);
      return getBalance(providerId); // already charged for this booking
    }
    const balanceAfter = Number(rows[0].balance);
    await sql`UPDATE wallet_transactions SET balance_after = ${balanceAfter} WHERE booking_id = ${bookingId} AND type = 'commission'`;
    return balanceAfter;
  }

  // No booking id (shouldn't normally happen): non-idempotent fallback.
  const rows = await sql`
    WITH upd AS (
      UPDATE provider_profiles SET balance = balance - ${commission}
      WHERE user_id = ${providerId}
      RETURNING balance
    )
    INSERT INTO wallet_transactions (provider_id, type, amount, balance_after, booking_id, description)
    SELECT ${providerId}, 'commission', ${-commission}, upd.balance, ${bookingId}, ${description} FROM upd
    RETURNING balance_after
  `;
  if (rows.length === 0) throw new Error(`Cannot charge commission: no provider profile for ${providerId}`);
  return Number(rows[0].balance_after);
}

/**
 * Charge a one-off fee (e.g. a boost) from the provider's wallet. Unlike commission,
 * this requires sufficient balance: the deduct only happens if `balance >= amount`,
 * so a provider can't boost into a negative balance. Returns { ok:false } if too low.
 */
export async function chargeWallet(
  providerId: string,
  amount: number,
  type: string,
  description: string
): Promise<{ ok: boolean; balance: number }> {
  const amt = round2(amount);
  if (!(amt > 0)) return { ok: true, balance: await getBalance(providerId) };
  // One statement: the balance only drops if the ledger line is written with it, and two
  // purchases at once can't both pass the balance check (the row update is atomic).
  const rows = await sql`
    WITH upd AS (
      UPDATE provider_profiles SET balance = balance - ${amt}
      WHERE user_id = ${providerId} AND balance >= ${amt}
      RETURNING balance
    )
    INSERT INTO wallet_transactions (provider_id, type, amount, balance_after, description)
    SELECT ${providerId}, ${type}, ${-amt}, upd.balance, ${description} FROM upd
    RETURNING balance_after
  `;
  if (rows.length === 0) return { ok: false, balance: await getBalance(providerId) };
  return { ok: true, balance: Number(rows[0].balance_after) };
}

/**
 * Refund the commission taken for a booking (e.g. when it's cancelled before work starts).
 * Idempotent + race-safe via the unique (booking_id, type) index: a booking can only ever
 * have one 'commission_refund'. No-op if there was no commission, or it's already refunded.
 */
export async function refundCommission(
  providerId: string,
  bookingId: string,
  description = "Commission refund (cancelled job)"
): Promise<void> {
  const refunded = await sql`
    WITH ins AS (
      INSERT INTO wallet_transactions (provider_id, type, amount, balance_after, booking_id, description)
      SELECT ${providerId}, 'commission_refund', -wt.amount, 0, ${bookingId}, ${description}
      FROM wallet_transactions wt
      WHERE wt.booking_id = ${bookingId} AND wt.type = 'commission' AND wt.amount <> 0
      ON CONFLICT (booking_id, type) WHERE booking_id IS NOT NULL DO NOTHING
      RETURNING id, amount
    )
    UPDATE provider_profiles SET balance = balance + (SELECT amount FROM ins)
    WHERE user_id = ${providerId} AND EXISTS (SELECT 1 FROM ins)
    RETURNING balance
  `;
  if (refunded.length === 0) return; // nothing to refund / already refunded
  await sql`UPDATE wallet_transactions SET balance_after = ${Number(refunded[0].balance)} WHERE booking_id = ${bookingId} AND type = 'commission_refund'`;
}

/**
 * Credit a confirmed top-up to the provider's balance. Idempotent by Pesepay
 * reference: the unique ledger index means a reference can only ever credit once,
 * so this is safe to call from both the webhook and the status poll.
 */
export async function creditTopup(providerId: string, amount: number, reference: string): Promise<void> {
  const amt = round2(Number(amount));
  if (!(amt > 0)) return;
  // One atomic statement: claim the reference (idempotent via the PARTIAL unique index —
  // the predicate must be restated in the ON CONFLICT target), increment the balance only
  // if the claim succeeded, then stamp balance_after. If the reference was already used,
  // `ins` is empty so nothing is credited (no double-credit, no money lost mid-way).
  // Claim the reference and credit the balance in ONE atomic, race-safe statement: the
  // INSERT ... ON CONFLICT acts as the lock (the partial unique index needs its predicate
  // restated), and the balance is bumped only if the claim succeeded. Returns the new
  // balance, or [] if this reference was already credited (duplicate webhook/poll).
  const credited = await sql`
    WITH ins AS (
      INSERT INTO wallet_transactions (provider_id, type, amount, balance_after, reference, description)
      VALUES (${providerId}, 'topup', ${amt}, 0, ${reference}, 'Wallet top-up')
      ON CONFLICT (reference) WHERE reference IS NOT NULL DO NOTHING
      RETURNING id
    )
    UPDATE provider_profiles SET balance = balance + ${amt}
    WHERE user_id = ${providerId} AND EXISTS (SELECT 1 FROM ins)
    RETURNING balance
  `;
  if (credited.length === 0) return; // already credited (or no such provider)
  // Stamp the running balance onto the ledger row (cosmetic; money is already correct).
  await sql`UPDATE wallet_transactions SET balance_after = ${Number(credited[0].balance)} WHERE reference = ${reference}`;
  void track(providerId, "topup_paid", { amount: amt });
  await notify(
    providerId,
    "payments",
    "Wallet topped up",
    `$${amt.toFixed(2)} was added to your PocketJobs balance.`,
    { entity: "wallet" }
  );
}
