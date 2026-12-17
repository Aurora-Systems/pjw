import type { NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { json, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

const deviceSchema = z.object({
  token: z.string().trim().min(20).max(4096),
  platform: z.enum(["android", "ios", "web"]).default("android"),
});

/**
 * POST /api/push/devices — this phone's Firebase (FCM) token for the signed-in user.
 * A token belongs to one phone; if someone else signs in on that phone it moves to them.
 */
export const POST = safe(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  await rateLimit(`push-device:${auth.sub}`, 30, 3600);
  const body = await parseBody(req, deviceSchema);
  await sql`
    INSERT INTO push_devices (token, user_id, platform)
    VALUES (${body.token}, ${auth.sub}, ${body.platform})
    ON CONFLICT (token) DO UPDATE
      SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, last_seen_at = now()
  `;
  return json({ ok: true });
});

const removeSchema = z.object({ token: z.string().trim().min(20).max(4096) });

/** DELETE /api/push/devices — on sign-out: stop sending this phone the user's notifications. */
export const DELETE = safe(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  const body = await parseBody(req, removeSchema);
  await sql`DELETE FROM push_devices WHERE token = ${body.token} AND user_id = ${auth.sub}`;
  return json({ ok: true });
});
