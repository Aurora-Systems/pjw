import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ALLOW_ORIGIN = process.env.CORS_ALLOW_ORIGIN || "*";

/**
 * The public base URL of the site, for building redirect/callback URLs (e.g. the
 * Didit return URL). Prefers APP_PUBLIC_URL, then the incoming request's
 * forwarded host (so it's correct on Netlify even if the env var is unset), and
 * only falls back to localhost in local dev.
 */
export function publicBaseUrl(req: NextRequest): string {
  if (process.env.APP_PUBLIC_URL) return process.env.APP_PUBLIC_URL.replace(/\/+$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "https";
  return host ? `${proto}://${host}` : "http://localhost:3000";
}

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": ALLOW_ORIGIN,
  "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

/**
 * JSON response with CORS headers applied (mobile app calls these cross-origin).
 *
 * `edgeCacheSeconds` is only for public data that is the same for everyone (no auth, no user
 * fields): Netlify's CDN then answers repeat requests itself instead of running the function
 * and querying Neon (about 0.5 s each), and serves the old copy while it refreshes.
 */
export function json(data: unknown, init?: { status?: number; edgeCacheSeconds?: number }) {
  const s = init?.edgeCacheSeconds;
  const headers: Record<string, string> = { ...corsHeaders };
  if (s && (init?.status ?? 200) === 200) {
    headers["Cache-Control"] = `public, max-age=60, stale-while-revalidate=${s}`;
    headers["Netlify-CDN-Cache-Control"] = `public, durable, s-maxage=${s}, stale-while-revalidate=86400`;
  }
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers,
  });
}

export function error(message: string, status = 400) {
  return json({ error: message }, { status });
}

/** Throwable HTTP error — `safe()` turns it into a CORS JSON response with the given status. */
export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
    this.name = "HttpError";
  }
}

/** Preflight handler — re-export as `OPTIONS` from any route that needs it. */
export function preflight() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

/**
 * Wrap a route handler so any *unhandled* throw becomes a CORS-enabled JSON 500.
 * Without this, an unexpected error (e.g. a DB hiccup) produces Next's bare 500
 * with no CORS headers, which the mobile client can only see as an opaque
 * "network error". Usage: `export const GET = safe(async (req) => { ... })`.
 */
export function safe<A extends unknown[]>(
  handler: (...args: A) => Promise<Response> | Response
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await handler(...args);
    } catch (e) {
      if (e instanceof HttpError) return error(e.message, e.status);
      // Lazy import to avoid any import cycle; central error capture (Sentry-ready).
      const { captureError } = await import("@/lib/observability");
      captureError(e, { scope: "api" });
      // The full error is logged above; clients get a human message only. Raw exception text
      // (SQL errors, constraint names, upstream API responses) must not reach users.
      return error("Something went wrong on our side. Please try again.", 500);
    }
  };
}
