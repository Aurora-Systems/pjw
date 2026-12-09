/**
 * Direct Google OAuth 2.0 (authorization-code flow), done server-side so we stay
 * in control of the session: we exchange the code, read the verified id_token,
 * map to a local user, and issue our own app JWT. No Neon Auth round-trip needed.
 */

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { siteUrl } from "@/lib/http";

/* ---- signed OAuth state (login-CSRF protection) ----
 * The state round-trips through Google. It is signed with the server secret and carries a random
 * nonce that is also kept in a short-lived HttpOnly cookie, so a callback only completes in the
 * same browser that started the sign-in, within 10 minutes, with values we issued.
 */
export const OAUTH_NONCE_COOKIE = "pj_oauth_nonce";
const STATE_TTL_MS = 10 * 60 * 1000;
const stateKey = () => `oauth-state:${process.env.JWT_SECRET ?? ""}`;

export type OAuthState = { role: string; platform: "web" | "mobile"; t: number; n: string };

export function newOAuthState(role: string, platform: "web" | "mobile"): { state: string; nonce: string } {
  const nonce = randomBytes(16).toString("base64url");
  const body = Buffer.from(JSON.stringify({ role, platform, t: Date.now(), n: nonce })).toString("base64url");
  const sig = createHmac("sha256", stateKey()).update(body).digest("base64url");
  return { state: `${body}.${sig}`, nonce };
}

/** The state's contents if it is genuine, fresh and belongs to this browser; otherwise null. */
export function readOAuthState(state: string | null, cookieNonce: string | null | undefined): OAuthState | null {
  if (!state || !cookieNonce || !process.env.JWT_SECRET) return null;
  const [body, sig] = state.split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", stateKey()).update(body).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(want);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const st = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as OAuthState;
    if (typeof st.t !== "number" || Date.now() - st.t > STATE_TTL_MS || st.t > Date.now() + 60_000) return null;
    const n1 = Buffer.from(String(st.n)), n2 = Buffer.from(String(cookieNonce));
    if (n1.length !== n2.length || !timingSafeEqual(n1, n2)) return null;
    return st;
  } catch {
    return null;
  }
}

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function redirectUri(): string {
  const base = siteUrl();
  return `${base}/api/auth/google/callback`;
}

/** Build the Google consent URL. `state` is opaque (we round-trip role/platform/nonce). */
export function consentUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID as string,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "online",
    prompt: "select_account",
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

/** Exchange an authorization code for the user's verified Google identity. */
export async function exchangeCode(code: string): Promise<GoogleIdentity> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID as string,
      client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.id_token) {
    throw new Error(data?.error_description || data?.error || "Google token exchange failed");
  }
  // id_token comes straight from Google's token endpoint over TLS using our secret,
  // so decoding the payload is sufficient (no separate signature check needed here).
  const payload = JSON.parse(Buffer.from(data.id_token.split(".")[1], "base64").toString("utf8"));
  return {
    sub: payload.sub,
    email: payload.email,
    email_verified: Boolean(payload.email_verified),
    name: payload.name,
    picture: payload.picture,
  };
}
