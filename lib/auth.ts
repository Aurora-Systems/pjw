import { SignJWT, jwtVerify } from "jose";
import crypto from "crypto";
import type { NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";
import { securityEvent } from "@/lib/observability";

const rawSecret = process.env.JWT_SECRET;
if (!rawSecret) {
  throw new Error("JWT_SECRET is not set");
}
const secret = new TextEncoder().encode(rawSecret);

export type UserRole = "customer" | "provider" | "corporate" | "admin";

export interface AuthPayload {
  sub: string; // user id
  role: UserRole;
  name: string;
  /** The device session this token belongs to (renewing sessions only). */
  sid?: string;
  /** This token passed the admin authenticator-code check. */
  mfa?: boolean;
  /** An admin whose token has NOT passed the code check yet: no admin powers until it does. */
  mfaPending?: boolean;
  /** This admin has an authenticator set up. */
  mfaEnrolled?: boolean;
}

/*
 * Sessions
 * --------
 * Legacy (older app builds, anything that doesn't ask for more): one 30-day token, as before.
 * Renewing (clients that send `X-PJ-Session: refresh`): a 1-hour sign-in token plus a refresh
 * token for that device. Each refresh swaps the refresh token for a new one; presenting an old
 * one again means it was copied, so that device session is shut down. Sessions end after 60
 * days without use, or 180 days at most, and can be signed out one device at a time.
 *
 * Admin two-step sign-in
 * ----------------------
 * An admin who has set up an authenticator (or every admin, with ADMIN_MFA_REQUIRED=true) has
 * no admin powers until the current token has passed a code check (`mfa` claim). That check
 * lasts 12 hours.
 */
const LEGACY_TTL = "30d";
const ACCESS_TTL = "1h";
const ACCESS_TTL_SECONDS = 3600;
const MFA_TTL_HOURS = 12;
const REFRESH_IDLE_DAYS = 60;
const REFRESH_MAX_DAYS = 180;

/*
 * Deploy order safety: if this code is live before the migration (scripts/migrate-sessions-mfa.mjs)
 * has run, the new columns don't exist yet. Then everything behaves exactly as before (legacy
 * tokens, no admin code check) instead of failing.
 */
let schemaReady: boolean | null = null;
const isMissingSchema = (e: unknown) => {
  const code = (e as { code?: string } | null)?.code;
  return code === "42703" || code === "42P01";
};

function mfaRequiredFor(role: string, totpEnabled: boolean): boolean {
  return role === "admin" && (totpEnabled || process.env.ADMIN_MFA_REQUIRED === "true");
}

/**
 * Mint a sign-in JWT. It embeds the user's current `token_version`; bumping that column (see
 * banUser / revoke-all) invalidates every previously issued token.
 */
export async function signToken(
  payload: AuthPayload,
  opts: { sid?: string; mfa?: boolean; ttl?: string } = {}
): Promise<string> {
  const rows = await sql`SELECT token_version FROM users WHERE id = ${payload.sub}`;
  const ver = rows.length ? Number(rows[0].token_version ?? 0) : 0;
  const claims: Record<string, unknown> = { role: payload.role, name: payload.name, ver };
  if (opts.sid) claims.sid = opts.sid;
  if (opts.mfa) claims.mfa = true;
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(opts.ttl ?? LEGACY_TTL)
    .sign(secret);
}

export type AuthError = "missing" | "expired" | "invalid" | "revoked" | "banned";

/**
 * Verify the bearer token AND re-check the user against the DB so we can:
 *  - revoke sessions (token_version bump, or a signed-out device session),
 *  - block soft-deleted/banned users (deleted_at),
 *  - serve the authoritative role (so a role switch takes effect immediately),
 *  - hold back admin powers until the admin code check has passed.
 * Returns the payload, or null with the reason in `outReason` (for callers that care).
 */
export async function getAuth(
  req: NextRequest,
  outReason?: { reason?: AuthError }
): Promise<AuthPayload | null> {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    if (outReason) outReason.reason = "missing";
    return null;
  }

  let claims;
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    claims = payload as typeof payload & { ver?: number; sid?: string; mfa?: boolean; name?: string };
  } catch (e) {
    const expired = !!e && typeof e === "object" && (e as { code?: string }).code === "ERR_JWT_EXPIRED";
    if (outReason) outReason.reason = expired ? "expired" : "invalid";
    return null;
  }
  const sub = String(claims.sub);
  const sid = typeof claims.sid === "string" && /^[0-9a-f-]{36}$/i.test(claims.sid) ? claims.sid : null;

  let row: Record<string, unknown> | undefined;
  if (schemaReady !== false) {
    try {
      const rows = await sql`
        SELECT u.role, u.full_name, u.token_version, u.deleted_at,
               (u.totp_enabled_at IS NOT NULL) AS totp_enabled,
               s.id AS session_id, s.revoked_at, s.expires_at
        FROM users u
        LEFT JOIN auth_sessions s ON s.id = ${sid}::uuid AND s.user_id = u.id
        WHERE u.id = ${sub}
      `;
      schemaReady = true;
      row = rows[0];
    } catch (e) {
      if (!isMissingSchema(e)) throw e;
      schemaReady = false;
    }
  }
  if (schemaReady === false) {
    const rows = await sql`SELECT role, full_name, token_version, deleted_at FROM users WHERE id = ${sub}`;
    row = rows[0];
  }

  if (!row || row.deleted_at) {
    if (outReason) outReason.reason = "banned";
    return null;
  }
  if (Number(claims.ver ?? 0) !== Number(row.token_version ?? 0)) {
    if (outReason) outReason.reason = "revoked";
    return null;
  }
  if (sid && (!row.session_id || row.revoked_at || new Date(String(row.expires_at)) <= new Date())) {
    if (outReason) outReason.reason = "revoked";
    return null;
  }

  const role = row.role as UserRole;
  const enrolled = row.totp_enabled === true || row.totp_enabled === "t" || row.totp_enabled === "true";
  const mfa = claims.mfa === true;
  return {
    sub,
    role,
    name: String(row.full_name ?? claims.name ?? ""),
    ...(sid ? { sid } : {}),
    ...(mfa ? { mfa } : {}),
    ...(role === "admin" ? { mfaEnrolled: enrolled, mfaPending: schemaReady === true && mfaRequiredFor(role, enrolled) && !mfa } : {}),
  };
}

/** True only for an admin whose sign-in has passed every check (including the code check). */
export function isAdmin(auth: AuthPayload | null | undefined): boolean {
  return !!auth && auth.role === "admin" && !auth.mfaPending;
}

/** Like getAuth but throws a 401 HttpError (caught by safe()) instead of returning null. */
export async function requireAuth(req: NextRequest): Promise<AuthPayload> {
  const reason: { reason?: AuthError } = {};
  const auth = await getAuth(req, reason);
  if (!auth) {
    throw new HttpError(
      reason.reason === "expired" ? "Your session has expired. Please sign in again." : "Unauthorized",
      401,
      reason.reason === "expired" ? "session_expired" : undefined
    );
  }
  return auth;
}

export const ADMIN_MFA_MESSAGE = "Enter the code from your authenticator app to open the admin console.";

/** Require an authenticated user with one of the given roles, else throw 401/403. */
export async function requireRole(req: NextRequest, ...roles: UserRole[]): Promise<AuthPayload> {
  const auth = await requireAuth(req);
  if (!roles.includes(auth.role)) {
    if (roles.includes("admin")) {
      securityEvent("auth.admin_denied", { user: auth.sub, role: auth.role, method: req.method, path: new URL(req.url).pathname });
    }
    throw new HttpError("Forbidden", 403);
  }
  if (auth.role === "admin" && auth.mfaPending) {
    throw new HttpError(ADMIN_MFA_MESSAGE, 403, "admin_mfa_required");
  }
  // Admin changes get their own shared limit (fails closed if it cannot be checked): generous
  // for a person working through a queue, but stops a stolen admin session being scripted.
  if (auth.role === "admin" && req.method !== "GET" && req.method !== "HEAD") {
    await rateLimit(`admin-write:${auth.sub}`, 300, 3600);
  }
  return auth;
}

/** Revoke all of a user's sessions, and optionally ban (soft-delete) the user. */
export async function banUser(userId: string, ban: boolean): Promise<void> {
  if (ban) {
    await sql`UPDATE users SET token_version = token_version + 1, deleted_at = now() WHERE id = ${userId}`;
  } else {
    await sql`UPDATE users SET token_version = token_version + 1, deleted_at = NULL WHERE id = ${userId}`;
  }
  await revokeAllSessions(userId, ban ? "banned" : "reset");
}

/* ---------------- renewing device sessions ---------------- */

const hashRefresh = (t: string) => crypto.createHash("sha256").update(`pj-refresh:${t}`).digest("hex");

/** Does this client handle short tokens + refresh? (Older app builds don't send the header.) */
export function wantsRefresh(req: Request): boolean {
  return (req.headers.get("x-pj-session") || "").toLowerCase() === "refresh";
}

export type IssuedSession = { token: string; refresh_token?: string; expires_in?: number };

/**
 * Sign someone in: a renewing device session for clients that support it, otherwise the
 * legacy 30-day token. `mfa` marks an admin who has just passed the code check.
 */
export async function issueSession(
  req: Request,
  user: { id: string; role: UserRole; full_name?: string | null },
  opts: { mfa?: boolean } = {}
): Promise<IssuedSession> {
  const payload: AuthPayload = { sub: user.id, role: user.role, name: String(user.full_name ?? "") };
  if (wantsRefresh(req) && schemaReady !== false) {
    const refresh = crypto.randomBytes(32).toString("base64url");
    try {
      const rows = await sql`
        INSERT INTO auth_sessions (user_id, refresh_hash, expires_at, mfa_at, user_agent, token_version)
        SELECT ${user.id}, ${hashRefresh(refresh)}, now() + make_interval(days => ${REFRESH_IDLE_DAYS}),
               ${opts.mfa ? new Date().toISOString() : null}, ${(req.headers.get("user-agent") || "").slice(0, 200)},
               token_version
        FROM users WHERE id = ${user.id}
        RETURNING id
      `;
      schemaReady = true;
      const token = await signToken(payload, { sid: String(rows[0].id), mfa: opts.mfa, ttl: ACCESS_TTL });
      return { token, refresh_token: refresh, expires_in: ACCESS_TTL_SECONDS };
    } catch (e) {
      if (!isMissingSchema(e)) throw e;
      schemaReady = false;
    }
  }
  return { token: await signToken(payload, { mfa: opts.mfa, ttl: opts.mfa ? `${MFA_TTL_HOURS}h` : LEGACY_TTL }) };
}

/** A fresh sign-in token for the same session (after a role switch, or the admin code check). */
export async function reissueToken(auth: AuthPayload, opts: { mfa?: boolean } = {}): Promise<IssuedSession> {
  const mfa = opts.mfa ?? auth.mfa;
  if (auth.sid) {
    return { token: await signToken(auth, { sid: auth.sid, mfa, ttl: ACCESS_TTL }), expires_in: ACCESS_TTL_SECONDS };
  }
  return { token: await signToken(auth, { mfa, ttl: mfa ? `${MFA_TTL_HOURS}h` : LEGACY_TTL }) };
}

/**
 * Swap a refresh token for a new sign-in token and a new refresh token. Throws 401 when the
 * session is over, or 409 when another request just renewed it (the client simply retries
 * with the token it now holds).
 */
export async function refreshSession(refreshToken: string): Promise<IssuedSession & { user_id: string }> {
  if (!refreshToken || refreshToken.length < 20 || refreshToken.length > 200) {
    throw new HttpError("Your session has ended. Please sign in again.", 401, "session_ended");
  }
  const h = hashRefresh(refreshToken);
  const rows = await sql`
    SELECT s.id, s.user_id, s.revoked_at, s.expires_at, s.created_at, s.mfa_at,
           s.token_version AS session_ver, u.token_version AS user_ver,
           u.role, u.full_name, u.deleted_at
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.refresh_hash = ${h}
  `;
  const s = rows[0];
  if (!s) {
    // An older refresh token: either two requests raced (fine, retry) or it was copied.
    const old = await sql`SELECT id, user_id, rotated_at FROM auth_sessions WHERE prev_hash = ${h} AND revoked_at IS NULL`;
    if (old[0]) {
      const racing = old[0].rotated_at && Date.now() - new Date(String(old[0].rotated_at)).getTime() < 30_000;
      if (racing) throw new HttpError("Please try again.", 409, "refresh_race");
      await sql`UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'refresh_reuse' WHERE id = ${old[0].id}`;
      securityEvent("auth.refresh_reuse", { user: String(old[0].user_id), session: String(old[0].id) });
    }
    throw new HttpError("Your session has ended. Please sign in again.", 401, "session_ended");
  }
  const tooOld = Date.now() - new Date(String(s.created_at)).getTime() > REFRESH_MAX_DAYS * 86400_000;
  const versionBumped = Number(s.session_ver ?? 0) !== Number(s.user_ver ?? 0); // "sign out everywhere"
  if (s.revoked_at || s.deleted_at || versionBumped || new Date(String(s.expires_at)) <= new Date() || tooOld) {
    throw new HttpError("Your session has ended. Please sign in again.", 401, "session_ended");
  }

  const next = crypto.randomBytes(32).toString("base64url");
  const upd = await sql`
    UPDATE auth_sessions
    SET prev_hash = refresh_hash, refresh_hash = ${hashRefresh(next)}, rotated_at = now(),
        last_used_at = now(), expires_at = now() + make_interval(days => ${REFRESH_IDLE_DAYS})
    WHERE id = ${s.id} AND refresh_hash = ${h} AND revoked_at IS NULL
    RETURNING id
  `;
  if (!upd[0]) throw new HttpError("Please try again.", 409, "refresh_race");

  const mfa = !!s.mfa_at && Date.now() - new Date(String(s.mfa_at)).getTime() < MFA_TTL_HOURS * 3600_000;
  const token = await signToken(
    { sub: String(s.user_id), role: s.role as UserRole, name: String(s.full_name ?? "") },
    { sid: String(s.id), mfa, ttl: ACCESS_TTL }
  );
  return { token, refresh_token: next, expires_in: ACCESS_TTL_SECONDS, user_id: String(s.user_id) };
}

/** Sign one device out (its refresh token stops working at once). */
export async function revokeSession(opts: { sid?: string; refreshToken?: string; userId?: string }, reason = "logout"): Promise<void> {
  if (schemaReady === false) return;
  try {
    if (opts.sid && opts.userId) {
      await sql`UPDATE auth_sessions SET revoked_at = now(), revoked_reason = ${reason} WHERE id = ${opts.sid} AND user_id = ${opts.userId} AND revoked_at IS NULL`;
    } else if (opts.refreshToken) {
      await sql`UPDATE auth_sessions SET revoked_at = now(), revoked_reason = ${reason} WHERE refresh_hash = ${hashRefresh(opts.refreshToken)} AND revoked_at IS NULL`;
    }
  } catch (e) {
    if (!isMissingSchema(e)) throw e;
  }
}

/** Sign a person out everywhere (their renewing sessions; bump token_version for the rest). */
export async function revokeAllSessions(userId: string, reason: string): Promise<void> {
  if (schemaReady === false) return;
  try {
    await sql`UPDATE auth_sessions SET revoked_at = now(), revoked_reason = ${reason} WHERE user_id = ${userId} AND revoked_at IS NULL`;
  } catch (e) {
    if (!isMissingSchema(e)) throw e;
  }
}

/** Record that this device session just passed the admin code check. */
export async function markSessionMfa(sid: string): Promise<void> {
  await sql`UPDATE auth_sessions SET mfa_at = now() WHERE id = ${sid}`;
}
