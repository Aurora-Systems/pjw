import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clientIp } from "@/lib/clientip";
import { memHit } from "@/lib/memlimit";

/**
 * The canonical public address of the site, for links and redirects. APP_PUBLIC_URL when set;
 * otherwise https://pocketjobs.co in production (never a host taken from the request, which a
 * caller could choose), and localhost in development.
 */
export function siteUrl(): string {
  const env = process.env.APP_PUBLIC_URL?.replace(/\/+$/, "");
  if (env) return env;
  return process.env.NODE_ENV === "production" ? "https://pocketjobs.co" : "http://localhost:3000";
}

/** Kept for existing callers: the site's public base URL (see siteUrl). */
export function publicBaseUrl(_req?: NextRequest): string {
  return siteUrl();
}

/* ---------------- CORS ---------------- */

/**
 * Who may call the API from a browser on another origin. Sign-in uses a bearer token (never a
 * cookie), so this is defence in depth rather than the only lock: only the website itself and the
 * phone apps (Capacitor serves them from capacitor://localhost on iOS and https://localhost or
 * http://localhost on Android) are allowed. Extra origins: CORS_ALLOW_ORIGIN, comma-separated.
 */
const FIXED_ORIGINS = new Set([
  "https://pocketjobs.co",
  "https://www.pocketjobs.co",
  "capacitor://localhost",
  "ionic://localhost",
  "https://localhost",
  "http://localhost",
]);
const EXTRA_ORIGINS = new Set(
  (process.env.CORS_ALLOW_ORIGIN || "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter((s) => s && s !== "*")
);

export function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  if (FIXED_ORIGINS.has(origin) || EXTRA_ORIGINS.has(origin)) return origin;
  // Local development servers (any port) outside production.
  if (process.env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return null;
}

const CORS_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const CORS_HEADERS = "Content-Type, Authorization, X-PJ-Session";

/** Add the CORS headers for this request's origin (nothing for an origin that isn't allowed). */
export function withCors(res: Response, req?: Request | null): Response {
  res.headers.append("Vary", "Origin");
  const origin = allowedOrigin(req?.headers.get("origin") ?? null);
  if (origin) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Methods", CORS_METHODS);
    res.headers.set("Access-Control-Allow-Headers", CORS_HEADERS);
    res.headers.set("Access-Control-Max-Age", "600");
  }
  return res;
}

/**
 * JSON response. CORS headers are added by safe() (it knows the request's origin).
 *
 * `edgeCacheSeconds` is only for public data that is the same for everyone (no auth, no user
 * fields): Netlify's CDN then answers repeat requests itself instead of running the function
 * and querying Neon (about 0.5 s each), and serves the old copy while it refreshes.
 */
export function json(data: unknown, init?: { status?: number; edgeCacheSeconds?: number }) {
  const s = init?.edgeCacheSeconds;
  const headers: Record<string, string> = {};
  if (s && (init?.status ?? 200) === 200) {
    headers["Cache-Control"] = `public, max-age=60, stale-while-revalidate=${s}`;
    headers["Netlify-CDN-Cache-Control"] = `public, durable, s-maxage=${s}, stale-while-revalidate=86400`;
  } else {
    // Personal API answers must never be stored by a browser or a shared cache.
    headers["Cache-Control"] = "no-store";
  }
  return NextResponse.json(data, { status: init?.status ?? 200, headers });
}

export function error(message: string, status = 400, code?: string) {
  return json(code ? { error: message, code } : { error: message }, { status });
}

/** Throwable HTTP error — `safe()` turns it into a JSON response with the given status. */
export class HttpError extends Error {
  status: number;
  /** Optional machine-readable reason for clients (e.g. "admin_mfa_required"). */
  code?: string;
  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "HttpError";
  }
}

/** Preflight handler: `export function OPTIONS(req: Request) { return preflight(req); }`. */
export function preflight(req?: Request) {
  return withCors(new NextResponse(null, { status: 204 }), req);
}

/* ---------------- default per-caller limit ---------------- */

/**
 * Every API route gets this safety net on top of its own limits: per caller address, in memory
 * (so it costs no database round trip and can't be switched off by a database outage). Reads
 * are generous; writes are tighter. Routes that matter (sign-in, money, messages, uploads...)
 * also have their own shared, database-backed limits.
 */
const DEFAULT_READS_PER_MIN = 300;
const DEFAULT_WRITES_PER_MIN = 60;

function defaultLimit(req: Request): boolean {
  const ip = clientIp(req as NextRequest);
  const write = req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS";
  const n = memHit(`api-${write ? "w" : "r"}:${ip}:${Math.floor(Date.now() / 60000)}`, 60);
  return n <= (write ? DEFAULT_WRITES_PER_MIN : DEFAULT_READS_PER_MIN);
}

/**
 * Memory-only per-address limit for routes that can't use safe() (webhooks, OAuth redirects,
 * health). True when the caller is over `perMin` requests a minute for `name`.
 */
export function overIpLimit(req: Request, name: string, perMin: number): boolean {
  const n = memHit(`ip-${name}:${clientIp(req as NextRequest)}:${Math.floor(Date.now() / 60000)}`, 60);
  return n > perMin;
}

/* ---------------- database errors that are the caller's fault ---------------- */

/**
 * Postgres errors caused by bad input (an id that isn't a uuid, a number out of range, a value
 * a CHECK rule refuses) are the caller's mistake, not ours: answer 400 instead of 500, without
 * echoing the database's wording.
 */
function inputErrorStatus(e: unknown): number | null {
  const code = (e as { code?: string } | null)?.code;
  if (!code) return null;
  if (code === "22P02" || code === "22003" || code === "22007" || code === "22008" || code === "22001") return 400;
  return null;
}

/**
 * Wrap a route handler: applies the default per-caller limit, adds CORS headers for allowed
 * origins, and turns any thrown error into a JSON response. Unexpected errors (a DB hiccup...)
 * become a plain 500: raw exception text (SQL errors, constraint names, upstream API responses)
 * never reaches users. Usage: `export const GET = safe(async (req) => { ... })`.
 */
export function safe<A extends unknown[]>(
  handler: (...args: A) => Promise<Response> | Response
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    const req = (args[0] instanceof Request ? args[0] : null) as Request | null;
    if (req && !defaultLimit(req)) {
      const { securityEvent } = await import("@/lib/observability");
      securityEvent("rate_limit.exceeded", { layer: "default", method: req.method, path: new URL(req.url).pathname });
      return withCors(error("Too many requests. Please wait a moment and try again.", 429), req);
    }
    try {
      return withCors(await handler(...args), req);
    } catch (e) {
      if (e instanceof HttpError) return withCors(error(e.message, e.status, e.code), req);
      const status = inputErrorStatus(e);
      if (status) return withCors(error("That request isn't valid.", status), req);
      // Lazy import to avoid any import cycle; central error capture (Sentry-ready).
      const { captureError } = await import("@/lib/observability");
      captureError(e, { scope: "api", path: req ? new URL(req.url).pathname : undefined });
      return withCors(error("Something went wrong on our side. Please try again.", 500), req);
    }
  };
}
