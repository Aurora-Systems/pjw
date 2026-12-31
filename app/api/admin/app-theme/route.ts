import type { NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { json, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { logAdminAction } from "@/lib/admin-audit";
import { activeTheme, readTheme, saveTheme, themeSchema } from "@/lib/appTheme";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/admin/app-theme — the stored setting (even if it hasn't started or has ended) and what is live now. */
export const GET = safe(async (req: NextRequest) => {
  await requireRole(req, "admin");
  const setting = await readTheme();
  return json({ setting, live: activeTheme(setting) });
});

/** PUT /api/admin/app-theme — body { theme, ends_at, starts_at? }. Changes every app and the website within 5 minutes. */
export const PUT = safe(async (req: NextRequest) => {
  const admin = await requireRole(req, "admin");
  const body = await parseBody(req, themeSchema);
  const before = await readTheme();
  const setting = await saveTheme(body, admin.sub);
  await logAdminAction({
    admin_id: admin.sub,
    action: "app.theme",
    target_type: "app",
    target_id: "theme",
    detail: { from: before, to: setting },
  });
  return json({ setting, live: activeTheme(setting) });
});
