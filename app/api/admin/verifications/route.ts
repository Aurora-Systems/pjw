import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { getAuth, isAdmin, ADMIN_MFA_MESSAGE } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { securityEvent } from "@/lib/observability";
import { logAdminAction } from "@/lib/admin-audit";
import { json, error, preflight, safe } from "@/lib/http";
import { notify } from "@/lib/notify";
import { assessSignup } from "@/lib/risk";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/admin/verifications — providers awaiting ID/verification review. */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  if (auth.role === "admin" && auth.mfaPending) return error(ADMIN_MFA_MESSAGE, 403, "admin_mfa_required");
  if (!isAdmin(auth)) {
    securityEvent("auth.admin_denied", { user: auth.sub, role: auth.role, method: req.method, path: "/api/admin/verifications" });
    return error("Admins only", 403);
  }

  const queue = await sql`
    SELECT u.id, u.full_name, u.email, u.id_verified, pp.primary_category, pp.license_verified
    FROM users u JOIN provider_profiles pp ON pp.user_id = u.id
    WHERE u.role = 'provider'
      AND u.id_verified = false
      AND u.verification_status IN ('unverified','pending')
      AND u.deleted_at IS NULL
    ORDER BY u.created_at ASC
  `;
  // Why each person is waiting: the same risk check automatic approval uses. Empty = nothing
  // suspicious (e.g. they signed up before automatic approval, or it is switched off).
  const flagged = await Promise.all(
    queue.map(async (q) => ({ ...q, flags: (await assessSignup(String(q.id)).catch(() => ({ reasons: [] as string[] }))).reasons }))
  );
  return json({ queue: flagged });
});

/** PATCH /api/admin/verifications — approve or reject a provider. */
export const PATCH = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  if (auth.role === "admin" && auth.mfaPending) return error(ADMIN_MFA_MESSAGE, 403, "admin_mfa_required");
  if (!isAdmin(auth)) {
    securityEvent("auth.admin_denied", { user: auth.sub, role: auth.role, method: req.method, path: "/api/admin/verifications" });
    return error("Admins only", 403);
  }
  await rateLimit(`admin-write:${auth.sub}`, 300, 3600);

  let body: { user_id?: string; action?: "approve" | "reject" };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  if (!body.user_id || !body.action) return error("user_id and action are required");

  if (body.action === "approve") {
    // Approving the ID confirms identity only. Do NOT assert license_verified here — the
    // platform never checks trade licenses, so claiming it would be a false credential.
    await sql`UPDATE users SET id_verified = true, verification_status = 'verified' WHERE id = ${body.user_id}`;
  } else {
    await sql`UPDATE users SET verification_status = 'rejected' WHERE id = ${body.user_id}`;
  }
  await notify(
    body.user_id,
    "system",
    `Verification ${body.action}d`,
    body.action === "approve" ? "Your identity is now verified." : "Please resubmit your documents."
  );
  await logAdminAction({
    admin_id: auth.sub,
    action: body.action === "approve" ? "user.verify" : "user.verify_reject",
    target_type: "user",
    target_id: body.user_id,
  });
  return json({ ok: true });
});
