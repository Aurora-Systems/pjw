import type { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, zDateText } from "@/lib/validate";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/provider/blocks — the provider's unavailability blocks (optionally within ?from&to). */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  if (auth.role !== "provider") return error("Providers only", 403);
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const blocks = await sql`
    SELECT id, start_at, end_at, reason FROM provider_blocks
    WHERE provider_id = ${auth.sub}
      AND (${from}::timestamptz IS NULL OR end_at >= ${from})
      AND (${to}::timestamptz IS NULL OR start_at <= ${to})
    ORDER BY start_at ASC
  `;
  return json({ blocks });
});

const blockSchema = z.object({
  start_at: zDateText,
  end_at: zDateText,
  reason: z.string().trim().max(300).nullish(),
});

/** POST /api/provider/blocks — block a time range. Body: { start_at, end_at, reason? }. */
export const POST = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`blocks:${auth.sub}`, 60, 3600);
  if (auth.role !== "provider") return error("Providers only", 403);
  const body = await parseBody(req, blockSchema);
  const rows = await sql`
    INSERT INTO provider_blocks (provider_id, start_at, end_at, reason)
    VALUES (${auth.sub}, ${body.start_at}, ${body.end_at}, ${body.reason ?? null})
    RETURNING id, start_at, end_at, reason
  `;
  return json({ block: rows[0] }, { status: 201 });
});
