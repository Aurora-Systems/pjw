import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/ratelimit";
import { requireAuth, requireRole } from "@/lib/auth";
import { error, json, preflight, safe } from "@/lib/http";
import { giftOpened, giftSeason, openGift, GIFT_FREE_WINS } from "@/lib/festiveGift";
import { freeWinsLeft } from "@/lib/wallet";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/festive/gift — whether the signed-in person has a Christmas present to open.
 * Only service providers can open one (it adds commission-free jobs); for everyone else the
 * present in the app is decoration. Outside the season: { season: null, can_open: false }.
 */
export const GET = safe(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  const season = giftSeason();
  if (!season || auth.role !== "provider") return json({ season, can_open: false, opened: false, free_wins: GIFT_FREE_WINS });
  let opened = true; // if the table isn't there yet, show nothing to open
  try {
    opened = await giftOpened(auth.sub, season);
  } catch {
    opened = true;
  }
  return json({ season, can_open: !opened, opened, free_wins: GIFT_FREE_WINS });
});

/**
 * POST /api/festive/gift — open this season's present: adds GIFT_FREE_WINS commission-free jobs,
 * once per provider per season (a second tap adds nothing). Returns how many free jobs are left.
 */
export const POST = safe(async (req: NextRequest) => {
  const auth = await requireRole(req, "provider");
  await rateLimit(`festive-gift:${auth.sub}`, 20, 3600);
  const season = giftSeason();
  if (!season) return error("The Christmas presents are back next December.", 400);
  const granted = await openGift(auth.sub, season);
  return json({ granted, free_wins: granted ? GIFT_FREE_WINS : 0, free_wins_left: await freeWinsLeft(auth.sub) });
});
