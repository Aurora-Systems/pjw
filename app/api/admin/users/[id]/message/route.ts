import type { NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { logAdminAction } from "@/lib/admin-audit";
import { notify } from "@/lib/notify";
import { sendEmail, adminMessageEmail } from "@/lib/email";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

const bodySchema = z.object({
  subject: z.string().trim().max(150).optional(),
  message: z.string().trim().min(1).max(5000),
  email: z.boolean().default(true),
  app: z.boolean().default(true),
});

/**
 * POST /api/admin/users/:id/message — contact one user from the admin console.
 * Sends any of: an email (support template, no-reply sender) and an in-app notification with a push.
 * Transactional, so it reaches people who unsubscribed from announcements. Logged in admin_actions.
 */
export const POST = safe(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireRole(req, "admin");
  const { id } = await params;
  const body = await parseBody(req, bodySchema);
  if (!body.email && !body.app) return error("Choose email, in-app, or both.");

  const rows = await sql`SELECT id, email, full_name FROM users WHERE id = ${id}`;
  const user = rows[0];
  if (!user) return error("User not found", 404);

  const subject = body.subject || "A message from PocketJobs";
  let emailed = false;
  if (body.email && user.email) {
    emailed = await sendEmail(String(user.email), subject, adminMessageEmail({ message: body.message }));
  }
  if (body.app) {
    const preview = body.message.length > 160 ? `${body.message.slice(0, 157)}...` : body.message;
    await notify(id, "system", subject, preview);
  }

  await logAdminAction({
    admin_id: admin.sub,
    action: "message_user",
    target_type: "user",
    target_id: id,
    detail: { subject, email: body.email, emailed, app: body.app, length: body.message.length },
  });
  return json({ ok: true, emailed, in_app: body.app, email_on_file: Boolean(user.email) });
});
