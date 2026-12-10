import type { NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { requireStepUp, resetFor } from "@/lib/adminMfa";
import { HttpError, json, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/admin/users/[id]/mfa-reset — body { reason? }. Another admin (who has passed their
 * own code check) switches off this admin's authenticator, e.g. after a lost phone. Signs them
 * out everywhere; they set it up again at their next sign-in. Logged to the admin audit log
 * (logAdminAction, inside resetFor).
 */
export const POST = safe(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireRole(req, "admin");
  const { id } = await params;
  let body: { reason?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* reason is optional */
  }
  if (id === admin.sub) throw new HttpError("Ask another admin to reset your own authenticator.", 400);
  await requireStepUp(req, admin);
  await resetFor(admin, id, typeof body.reason === "string" ? body.reason.trim().slice(0, 500) || null : null);
  return json({ ok: true });
});
