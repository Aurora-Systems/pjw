import crypto from "node:crypto";
import type { NextRequest } from "next/server";

/**
 * Whether a scheduled-job call carries CRON_SECRET. Compared through a hash in constant time, so
 * response times say nothing about how close a guess was. Use the x-cron-secret header; ?key= still
 * works for schedulers set up that way, but it lands in access logs, so each use is logged.
 */
export function cronAllowed(req: NextRequest, secret: string): boolean {
  const header = req.headers.get("x-cron-secret");
  const given = header || req.nextUrl.searchParams.get("key");
  if (!given) return false;
  const hash = (s: string) => crypto.createHash("sha256").update(s).digest();
  const ok = crypto.timingSafeEqual(hash(given), hash(secret));
  if (ok && !header) console.warn("[cron] called with ?key=; move the secret to the x-cron-secret header");
  return ok;
}
