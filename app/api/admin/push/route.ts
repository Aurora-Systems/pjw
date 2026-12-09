import type { NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { json, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { logAdminAction } from "@/lib/admin-audit";
import { pushAudienceCounts, pushBroadcastSchema, sendPushBroadcast } from "@/lib/pushBroadcast";

export const runtime = "nodejs";
export const maxDuration = 60;

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/admin/push — how many people each audience reaches, and how many allow push. */
export const GET = safe(async (req: NextRequest) => {
  await requireRole(req, "admin");
  return json({ audiences: await pushAudienceCounts() });
});

/**
 * POST /api/admin/push — notify everyone in an audience: an in-app notification for each person
 * and a push to their devices. dry_run returns the head-count without sending. Audited.
 */
export const POST = safe(async (req: NextRequest) => {
  const admin = await requireRole(req, "admin");
  const body = await parseBody(req, pushBroadcastSchema);
  const result = await sendPushBroadcast(body);
  if (!body.dry_run) {
    await logAdminAction({
      admin_id: admin.sub,
      action: "push.broadcast",
      target_type: "audience",
      target_id: body.audience,
      detail: { title: body.title, link: body.link, ...result },
    });
  }
  return json(result);
});
