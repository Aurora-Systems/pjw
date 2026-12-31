import type { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, zNumeric } from "@/lib/validate";
import { rateLimit } from "@/lib/ratelimit";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/provider/services — the signed-in provider's services. */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  if (auth.role !== "provider") return error("Providers only", 403);
  const services = await sql`
    SELECT id, category, title, rate, rate_type FROM provider_services WHERE provider_id = ${auth.sub} ORDER BY title
  `;
  return json({ services });
});

const serviceSchema = z.object({
  category: z.string().trim().max(80).nullish(),
  title: z.string().trim().min(1).max(200),
  rate: zNumeric(0, 1_000_000),
  rate_type: z.string().max(20).nullish(),
});

/** POST /api/provider/services — add a service (category, title, rate, rate_type). */
export const POST = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`service:${auth.sub}`, 30, 3600);
  if (auth.role !== "provider") return error("Providers only", 403);

  const body = await parseBody(req, serviceSchema);
  const rateType = ["hourly", "fixed", "min"].includes(body.rate_type || "")
    ? body.rate_type
    : "hourly";

  const rows = await sql`
    INSERT INTO provider_services (provider_id, category, title, rate, rate_type)
    VALUES (${auth.sub}, ${body.category || null}, ${body.title}, ${body.rate}, ${rateType})
    RETURNING id, category, title, rate, rate_type
  `;
  return json({ service: rows[0] }, { status: 201 });
});
