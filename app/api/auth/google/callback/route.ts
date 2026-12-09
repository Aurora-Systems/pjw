import type { NextRequest } from "next/server";
import { siteUrl, overIpLimit } from "@/lib/http";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { exchangeCode, readOAuthState, OAUTH_NONCE_COOKIE } from "@/lib/google";
import { resolveLocalUser } from "@/lib/users";
import { signToken, type UserRole } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * GET /api/auth/google/callback — Google redirects here with ?code&state.
 * We exchange the code, map to a local user, mint our app JWT, then hand it back:
 *  - web: redirect to /auth/complete#token=… (a page that stores it)
 *  - mobile: redirect to the app's deep link with the token
 */
export async function GET(req: NextRequest) {
  if (overIpLimit(req, "google", 20)) return new NextResponse("Too many requests", { status: 429 });
  const base = siteUrl();
  // Disabled unless ENABLE_GOOGLE_AUTH=true — prevents OAuth from minting accounts that bypass OTP.
  if (process.env.ENABLE_GOOGLE_AUTH !== "true") {
    return NextResponse.redirect(`${base}/login?error=google_disabled`);
  }
  const scheme = process.env.MOBILE_DEEPLINK_SCHEME || "co.pocketjobs.app";
  const p = req.nextUrl.searchParams;
  const code = p.get("code");
  const error = p.get("error");

  // Only a state we signed, issued to this same browser in the last 10 minutes, is accepted
  // (stops "login CSRF": someone finishing their own Google sign-in inside your browser).
  const state = readOAuthState(p.get("state"), req.cookies.get(OAUTH_NONCE_COOKIE)?.value);
  const platform = state?.platform === "mobile" ? "mobile" : "web";
  const role: UserRole = state && ["customer", "provider", "corporate"].includes(state.role) ? (state.role as UserRole) : "customer";

  const fail = (msg: string) =>
    platform === "mobile"
      ? NextResponse.redirect(`${scheme}://google-auth?error=${encodeURIComponent(msg)}`)
      : NextResponse.redirect(`${base}/login?error=${encodeURIComponent(msg)}`);

  if (error || !code) return fail(error || "google_cancelled");
  if (!state) {
    const { securityEvent } = await import("@/lib/observability");
    securityEvent("auth.oauth_state_rejected", {});
    return fail("google_state_invalid");
  }

  try {
    const id = await exchangeCode(code);
    if (!id.email || !id.email_verified) return fail("email_unverified");

    const user = await resolveLocalUser(`google:${id.sub}`, id.email, id.name, role, undefined, true);
    if (!user) return fail("google_failed");
    if (id.picture) {
      await sql`UPDATE users SET avatar_url = COALESCE(avatar_url, ${id.picture}) WHERE id = ${user.id}`;
    }
    const token = await signToken({ sub: user.id, role: user.role, name: user.full_name });

    return platform === "mobile"
      ? NextResponse.redirect(`${scheme}://google-auth?token=${encodeURIComponent(token)}`)
      : NextResponse.redirect(`${base}/auth/complete#token=${encodeURIComponent(token)}`);
  } catch (e) {
    const { captureError } = await import("@/lib/observability");
    captureError(e, { scope: "google_oauth" });
    return fail("google_failed");
  }
}
