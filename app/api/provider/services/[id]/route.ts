import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** DELETE /api/provider/services/:id — remove one of the provider's services. */
export const DELETE = safe(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`service:${auth.sub}`, 30, 3600);
  if (auth.role !== "provider") return error("Providers only", 403);
  const { id } = await params;
  await sql`DELETE FROM provider_services WHERE id = ${id} AND provider_id = ${auth.sub}`;
  return json({ ok: true });
});
