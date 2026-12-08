import { sql } from "@/lib/db";

/**
 * The Christmas present in the app: once per season each service provider can open one present,
 * which adds GIFT_FREE_WINS commission-free jobs on top of the usual FREE_WINS (lib/wallet.ts).
 * Recorded in festive_gifts (scripts/migrate-festive-gifts.mjs), one row per person per season,
 * so it can never be claimed twice.
 */

export const GIFT_FREE_WINS = 1;

/**
 * The season the present belongs to ("xmas-2026" runs 1 Dec 2026 to 6 Jan 2027), or null outside
 * it. Uses Harare time (UTC+2) so the season opens and closes at local midnight.
 */
export function giftSeason(d: Date = new Date()): string | null {
  const local = new Date(d.getTime() + 2 * 60 * 60 * 1000);
  const m = local.getUTCMonth();
  const y = local.getUTCFullYear();
  if (m === 11) return `xmas-${y}`;
  if (m === 0 && local.getUTCDate() <= 6) return `xmas-${y - 1}`;
  return null;
}

/**
 * Extra free jobs this person has from presents. 0 if the table isn't there yet (a deploy that
 * runs before the migration), so commission keeps working exactly as before.
 */
export async function giftFreeWins(userId: string): Promise<number> {
  try {
    const rows = await sql`SELECT COALESCE(SUM(free_wins), 0)::int AS n FROM festive_gifts WHERE user_id = ${userId}`;
    return Number(rows[0]?.n ?? 0);
  } catch {
    return 0;
  }
}

/** Whether this person has already opened this season's present. */
export async function giftOpened(userId: string, season: string): Promise<boolean> {
  const rows = await sql`SELECT 1 FROM festive_gifts WHERE user_id = ${userId} AND season = ${season}`;
  return rows.length > 0;
}

/** Opens the present: true the first time, false if it was already opened (nothing added). */
export async function openGift(userId: string, season: string): Promise<boolean> {
  const rows = await sql`
    INSERT INTO festive_gifts (user_id, season, free_wins)
    VALUES (${userId}, ${season}, ${GIFT_FREE_WINS})
    ON CONFLICT (user_id, season) DO NOTHING
    RETURNING user_id
  `;
  return rows.length > 0;
}
