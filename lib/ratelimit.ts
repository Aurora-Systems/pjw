import { sql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { securityEvent } from "@/lib/observability";
import { memHit } from "@/lib/memlimit";

export { clientIp, isCloudflareEdge } from "@/lib/clientip";
export { resetMemoryLimits } from "@/lib/memlimit";

/*
 * Rate limiting, in two layers that never both disappear:
 *
 * 1. In memory, inside each server instance. Always applied first and needs nothing else, so a
 *    database outage can't switch it off. It only sees its own instance's traffic, which is why
 *    there is a second layer.
 * 2. In Postgres (rate_limits), shared by every instance. If that store errors, nothing is
 *    silently allowed: "sensitive" limits (sign-in codes, money, admin) refuse the request
 *    (fail closed), and every other limit carries on in memory at half its normal allowance.
 */

/* ---------------- layer 2: Postgres ---------------- */

/** Keys whose limits must never run without the shared store (sign-in, money, admin). */
const SENSITIVE = /^(otp-|auth-|wallet|topup|boost|payment|admin|festive-gift|verify|account-delete|bid-accept)/;

export type LimitOptions = {
  /** Refuse the request if the shared store is down (default: on for sign-in/money/admin keys). */
  failClosed?: boolean;
};

const TOO_MANY = "Too many requests. Please wait a moment and try again.";

/**
 * Fixed-window rate limit. Throws HttpError(429) when `key` has been hit more than `limit` times
 * in the current `windowSec` window, or 503 when a sensitive limit can't be checked.
 */
export async function rateLimit(key: string, limit: number, windowSec: number, opts: LimitOptions = {}): Promise<void> {
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const bucket = `${key}:${win}`;

  // Layer 1, always.
  const local = memHit(bucket, windowSec);
  if (local > limit) {
    securityEvent("rate_limit.exceeded", { key: redactKey(key), layer: "memory", limit, windowSec });
    throw new HttpError(TOO_MANY, 429);
  }

  // Layer 2, shared.
  let count: number;
  try {
    const rows = await sql`
      INSERT INTO rate_limits (bucket, count, expires_at)
      VALUES (${bucket}, 1, now() + (${windowSec} || ' seconds')::interval)
      ON CONFLICT (bucket) DO UPDATE SET count = rate_limits.count + 1
      RETURNING count
    `;
    count = Number(rows[0]?.count ?? 0);
  } catch (e) {
    const failClosed = opts.failClosed ?? SENSITIVE.test(key);
    securityEvent("rate_limit.store_unavailable", { key: redactKey(key), failClosed, error: e instanceof Error ? e.message : String(e) });
    if (failClosed) throw new HttpError("This is temporarily unavailable. Please try again in a minute.", 503);
    // Degraded mode: memory only, at half the normal allowance.
    if (local > Math.max(1, Math.floor(limit / 2))) throw new HttpError(TOO_MANY, 429);
    return;
  }
  if (count > limit) {
    securityEvent("rate_limit.exceeded", { key: redactKey(key), layer: "shared", limit, windowSec, count });
    throw new HttpError(TOO_MANY, 429);
  }
}

/** Keys can hold an email address: keep the domain, hide the person. */
function redactKey(key: string): string {
  return key.replace(/[^:@\s]+@([^:\s]+)/g, "***@$1");
}
