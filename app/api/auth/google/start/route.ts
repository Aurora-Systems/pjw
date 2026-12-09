import type { NextRequest } from "next/server";
import { siteUrl, overIpLimit } from "@/lib/http";
import { NextResponse } from "next/server";
import { consentUrl, isGoogleConfigured, newOAuthState, OAUTH_NONCE_COOKIE } from "@/lib/google";

export const runtime = "nodejs";

/**
 * GET /api/auth/google/start?role=&platform= — kicks off Google OAuth.
 * Redirects the browser to Google's consent screen.
 */
export async function GET(req: NextRequest) {
  if (overIpLimit(req, "google", 20)) return new NextResponse("Too many requests", { status: 429 });
  const base = siteUrl();
  // Google sign-in is disabled (we use passwordless email OTP). This endpoint stays
  // dormant unless ENABLE_GOOGLE_AUTH=true, so it can't create accounts that skip OTP.
  if (process.env.ENABLE_GOOGLE_AUTH !== "true") {
    return NextResponse.redirect(`${base}/login?error=google_disabled`);
  }
  if (!isGoogleConfigured()) {
    return NextResponse.redirect(`${base}/login?error=google_not_configured`);
  }
  const p = req.nextUrl.searchParams;
  const role = p.get("role") || "customer";
  const platform = p.get("platform") === "mobile" ? "mobile" : "web";
  const { state, nonce } = newOAuthState(role, platform);
  const res = NextResponse.redirect(consentUrl(state));
  res.cookies.set(OAUTH_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  return res;
}
