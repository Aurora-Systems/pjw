import { sql } from "@/lib/db";
import { json, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

export const GET = safe(async () => {
  const categories = await sql`
    SELECT id, name, slug, icon, sector FROM categories ORDER BY sort_order ASC
  `;
  // Categories only change with a seed/deploy, so the CDN can hold them for an hour.
  return json({ categories }, { edgeCacheSeconds: 3600 });
});
