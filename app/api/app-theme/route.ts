import { json, preflight, safe } from "@/lib/http";
import { activeTheme, readTheme } from "@/lib/appTheme";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/app-theme — public. The seasonal theme showing right now and when it ends:
 * { theme: "none" | "fireworks" | "christmas", ends_at: ISO | null }. Never cached, so an admin's
 * change reaches open apps at their next check (every 5 minutes).
 */
export const GET = safe(async () => json(activeTheme(await readTheme())));
