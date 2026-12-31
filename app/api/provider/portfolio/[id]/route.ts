import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { json, error, preflight, safe } from "@/lib/http";
import { deleteObject, keyFromPublicUrl } from "@/lib/r2";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

async function uploadInUse(url: string): Promise<boolean> {
  const used = await sql`
    SELECT 1 WHERE EXISTS (SELECT 1 FROM users WHERE avatar_url = ${url})
      OR EXISTS (SELECT 1 FROM provider_portfolio WHERE url = ${url})
      OR EXISTS (SELECT 1 FROM jobs WHERE ${url} = ANY(photos))
      OR EXISTS (SELECT 1 FROM reviews WHERE ${url} = ANY(photos))
      OR EXISTS (SELECT 1 FROM messages WHERE attachment_url = ${url})
  `;
  return used.length > 0;
}

/** DELETE /api/provider/portfolio/:id — remove a portfolio item (and its R2 object). */
export const DELETE = safe(async (
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`portfolio:${auth.sub}`, 30, 3600);
  if (auth.role !== "provider") return error("Providers only", 403);
  const { id } = await params;
  const rows = await sql`
    DELETE FROM provider_portfolio WHERE id = ${id} AND provider_id = ${auth.sub} RETURNING url
  `;
  const url = rows[0]?.url as string | undefined;
  const key = keyFromPublicUrl(url);
  // Upload links are public, so someone could add another person's photo to their portfolio and
  // "remove" it to destroy the original. Only delete a file nothing else points to.
  if (key && !(await uploadInUse(url!))) {
    // Best-effort: don't fail the request if the object is already gone.
    await deleteObject(key).catch(() => undefined);
  }
  return json({ ok: true });
});
