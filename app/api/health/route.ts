import { sql } from "@/lib/db";
import { json, error, overIpLimit } from "@/lib/http";
import { isPushConfigured } from "@/lib/push";
import { isFcmConfigured } from "@/lib/fcm";
import { isEmailConfigured } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/health — unauthenticated liveness/readiness probe (DB round-trip). */
export async function GET(req: Request) {
  if (overIpLimit(req, "health", 60)) return error("Too many requests", 429);
  try {
    await sql`SELECT 1`;
    return json({
      ok: true,
      db: "up",
      // Open /api/health in a browser to check production is configured to send notifications.
      push_configured: isPushConfigured(),
      // true only when the Firebase keys are set (push_configured is also true with just the old OneSignal keys).
      push_firebase: isFcmConfigured(),
      email_configured: isEmailConfigured(),
      cron_configured: Boolean(process.env.CRON_SECRET),
      commit: process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || null,
    });
  } catch {
    return error("Database unavailable", 503);
  }
}
