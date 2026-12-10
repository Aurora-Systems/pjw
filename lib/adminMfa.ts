import QRCode from "qrcode";
import { sql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { securityEvent } from "@/lib/observability";
import { logAdminAction } from "@/lib/admin-audit";
import { rateLimit } from "@/lib/ratelimit";
import {
  newSecret,
  sealSecret,
  openSecret,
  otpauthUrl,
  verifyCode,
  newRecoveryCodes,
  hashRecovery,
} from "@/lib/totp";
import type { AuthPayload } from "@/lib/auth";

/** Admin accounts only (the code check itself may still be pending: that's what these are for). */
function assertAdmin(auth: AuthPayload) {
  if (auth.role !== "admin") {
    securityEvent("auth.admin_denied", { user: auth.sub, role: auth.role, path: "/api/auth/mfa" });
    throw new HttpError("Forbidden", 403);
  }
}

async function loadMfa(userId: string) {
  const rows = await sql`
    SELECT email, totp_secret, totp_enabled_at, totp_last_step, totp_recovery
    FROM users WHERE id = ${userId}
  `;
  if (!rows[0]) throw new HttpError("Unauthorized", 401);
  return rows[0];
}

/**
 * Step 1 of setting up the authenticator: a new secret (stored sealed, not yet switched on) and
 * a QR code to scan. Refused once switched on: changing it then needs another admin to reset it,
 * so someone holding only an email sign-in can't replace an admin's second factor.
 */
export async function startSetup(auth: AuthPayload) {
  assertAdmin(auth);
  const u = await loadMfa(auth.sub);
  if (u.totp_enabled_at) throw new HttpError("Your authenticator is already set up.", 409, "mfa_already_enabled");
  const secret = newSecret();
  await sql`UPDATE users SET totp_secret = ${sealSecret(secret)}, totp_last_step = NULL WHERE id = ${auth.sub} AND totp_enabled_at IS NULL`;
  const url = otpauthUrl(secret, String(u.email ?? "admin"));
  const qr_svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return { secret, otpauth_url: url, qr_svg };
}

/**
 * Step 2: the first code from the app proves it was scanned. Switches the check on, returns ten
 * one-time recovery codes (shown once), and signs out every other session so nothing that
 * predates the second factor keeps admin access.
 */
export async function finishSetup(auth: AuthPayload, code: string) {
  assertAdmin(auth);
  const u = await loadMfa(auth.sub);
  if (u.totp_enabled_at) throw new HttpError("Your authenticator is already set up.", 409, "mfa_already_enabled");
  if (!u.totp_secret) throw new HttpError("Start the setup first.", 400, "mfa_not_started");
  const step = verifyCode(openSecret(String(u.totp_secret)), code, null);
  if (step == null) {
    securityEvent("auth.mfa_failed", { user: auth.sub, stage: "setup" });
    throw new HttpError("That code isn't right. Check the time on your phone and try the newest code.", 400, "mfa_bad_code");
  }
  const recovery = newRecoveryCodes();
  const done = await sql`
    UPDATE users
    SET totp_enabled_at = now(), totp_last_step = ${step}, totp_recovery = ${recovery.map(hashRecovery)},
        token_version = token_version + 1
    WHERE id = ${auth.sub} AND totp_enabled_at IS NULL
    RETURNING id
  `;
  if (!done[0]) throw new HttpError("Your authenticator is already set up.", 409, "mfa_already_enabled");
  await sql`UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'mfa_enabled' WHERE user_id = ${auth.sub} AND revoked_at IS NULL`;
  securityEvent("admin.mfa_enabled", { user: auth.sub });
  await logAdminAction({ admin_id: auth.sub, action: "admin.mfa_enabled", target_type: "user", target_id: auth.sub });
  return { recovery_codes: recovery };
}

/**
 * The code check: a 6-digit code from the app (each works once) or one of the recovery codes
 * (each works once). Throws 400 on a wrong code.
 */
export async function checkCode(auth: AuthPayload, code: string): Promise<{ usedRecovery: boolean; recoveryLeft?: number }> {
  assertAdmin(auth);
  const u = await loadMfa(auth.sub);
  if (!u.totp_enabled_at || !u.totp_secret) throw new HttpError("Set up your authenticator first.", 400, "mfa_not_enabled");
  const c = String(code || "").trim();

  if (/^\d{6}$/.test(c.replace(/\s/g, ""))) {
    const last = u.totp_last_step == null ? null : Number(u.totp_last_step);
    const step = verifyCode(openSecret(String(u.totp_secret)), c, last);
    if (step != null) {
      // Claim the step atomically so the same code can't be used twice, even in parallel.
      const ok = await sql`
        UPDATE users SET totp_last_step = ${step}
        WHERE id = ${auth.sub} AND (totp_last_step IS NULL OR totp_last_step < ${step})
        RETURNING id
      `;
      if (ok[0]) return { usedRecovery: false };
    }
  } else if (/^[a-z0-9]{4}-?[a-z0-9]{4}$/i.test(c)) {
    const norm = c.includes("-") ? c : `${c.slice(0, 4)}-${c.slice(4)}`;
    const h = hashRecovery(norm);
    const ok = await sql`
      UPDATE users SET totp_recovery = array_remove(totp_recovery, ${h})
      WHERE id = ${auth.sub} AND ${h} = ANY(totp_recovery)
      RETURNING cardinality(totp_recovery) AS left
    `;
    if (ok[0]) {
      securityEvent("admin.mfa_recovery_used", { user: auth.sub, left: Number(ok[0].left) });
      return { usedRecovery: true, recoveryLeft: Number(ok[0].left) };
    }
  }
  securityEvent("auth.mfa_failed", { user: auth.sub, stage: "verify" });
  throw new HttpError("That code isn't right. Try the newest code in your authenticator app.", 400, "mfa_bad_code");
}

/** Another admin switches off someone's authenticator (lost phone and recovery codes). */
export async function resetFor(admin: AuthPayload, targetId: string, reason: string | null) {
  if (admin.sub === targetId) throw new HttpError("Ask another admin to reset your own authenticator.", 400);
  const rows = await sql`
    UPDATE users
    SET totp_secret = NULL, totp_enabled_at = NULL, totp_last_step = NULL, totp_recovery = NULL,
        token_version = token_version + 1
    WHERE id = ${targetId} AND role = 'admin'
    RETURNING id
  `;
  if (!rows[0]) throw new HttpError("Admin not found", 404);
  await sql`UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'mfa_reset' WHERE user_id = ${targetId} AND revoked_at IS NULL`;
  securityEvent("admin.mfa_reset", { by: admin.sub, target: targetId });
  await logAdminAction({ admin_id: admin.sub, action: "admin.mfa_reset", target_type: "user", target_id: targetId, reason });
}

/** For /api/auth/me: what the admin console needs to know. */
export async function mfaStatus(auth: AuthPayload) {
  if (auth.role !== "admin") return null;
  return {
    enrolled: !!auth.mfaEnrolled,
    required: !!auth.mfaEnrolled || process.env.ADMIN_MFA_REQUIRED === "true",
    verified: !!auth.mfa,
    pending: !!auth.mfaPending,
  };
}

export const STEP_UP_MESSAGE = "Enter a fresh code from your authenticator app to confirm this change.";

/**
 * Step-up check for the most sensitive admin actions (moving money, changing roles, banning,
 * resetting another admin's authenticator): a stolen or left-open admin session isn't enough,
 * the request must carry a fresh code (header `X-Admin-Code`). Admins who haven't set up an
 * authenticator yet skip it (they are nagged to, and ADMIN_MFA_REQUIRED=true blocks them).
 * Same guessing limits as the sign-in code check.
 */
export async function requireStepUp(req: Request, auth: AuthPayload): Promise<void> {
  if (auth.role !== "admin" || !auth.mfaEnrolled) return;
  const code = (req.headers.get("x-admin-code") || "").trim();
  if (!code) throw new HttpError(STEP_UP_MESSAGE, 403, "admin_code_required");
  await rateLimit(`auth-mfa:${auth.sub}`, 10, 600);
  await rateLimit(`auth-mfa-day:${auth.sub}`, 30, 86400);
  await checkCode(auth, code);
}
