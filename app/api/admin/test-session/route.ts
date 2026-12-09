import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireRole, signToken } from "@/lib/auth";
import { json, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { logAdminAction } from "@/lib/admin-audit";
import { ensureTestAccount } from "@/lib/testAccounts";
import { getSessionUser } from "@/lib/users";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

const bodySchema = z.object({ as: z.enum(["customer", "provider"]) });

/**
 * POST /api/admin/test-session  { as: "customer" | "provider" }
 *
 * Signs the admin into THEIR OWN test client or test service provider (lib/testAccounts.ts), so
 * they can use the app as either side without logging out. Never any other user's account. The
 * admin's own session is kept by the browser and restored with "Back to admin". Audit-logged.
 */
export const POST = safe(async (req: NextRequest) => {
  const admin = await requireRole(req, "admin");
  const { as } = await parseBody(req, bodySchema);
  const { id, created } = await ensureTestAccount(admin.sub, as);
  const user = await getSessionUser(id);
  const token = await signToken({ sub: id, role: as, name: String(user?.full_name ?? "") });
  await logAdminAction({
    admin_id: admin.sub,
    action: "admin.test_session",
    target_type: "user",
    target_id: id,
    detail: { as, created },
  });
  return json({ token, user });
});
