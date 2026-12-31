import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Guard rails for the API, checked on every test run so a new route can't quietly ship
 * without them:
 *  1. Every route checks who is calling, unless it's on the public list below.
 *  2. Every /api/admin route checks for the admin role.
 *  3. Every admin route that changes something writes to the admin audit log.
 *  4. Routes where people create things are rate limited.
 */

const API = join(process.cwd(), "app", "api");

function routes(dir = API): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return routes(p);
    return name === "route.ts" ? [p] : [];
  });
}
const rel = (p: string) => relative(API, p).split(sep).join("/").replace(/\/route\.ts$/, "");
const all = routes().map((p) => ({ name: rel(p), src: readFileSync(p, "utf8") }));

/** Open to anyone on purpose, each for a reason. */
const PUBLIC: Record<string, string> = {
  activity: "public marketplace activity on the home screen",
  "app-theme": "which seasonal theme is showing and when it ends",
  "app-version": "which app version is in the stores (the update prompt)",
  categories: "list of job categories",
  "price-guide": "typical prices for a category",
  providers: "public worker directory",
  "providers/[id]": "public worker profile",
  testimonials: "public testimonials",
  health: "uptime check (details need CRON_SECRET)",
  "auth/otp/request": "sign-in: rate limited",
  "auth/otp/verify": "sign-in: rate limited",
  "auth/dev-login": "returns 404 unless ALLOW_DEV_LOGIN, never mints admin",
  "auth/google/start": "disabled unless ENABLE_GOOGLE_AUTH",
  "auth/google/callback": "disabled unless ENABLE_GOOGLE_AUTH",
  "email/unsubscribe": "signed one-click unsubscribe link",
  "payments/initiate": "disabled (returns 410)",
  "payments/webhook": "re-checks every payment with Pesepay, never trusts the body",
  "verification/webhook": "Didit signature checked",
  "cron/engagement": "CRON_SECRET",
  "cron/reconcile-payments": "CRON_SECRET",
  "cron/rescue-jobs": "CRON_SECRET",
  "csp-report": "browsers send CSP violation reports without signing in; capped per address, stores nothing",
  "auth/refresh": "the refresh token (256-bit, single use) is the proof; capped per address",
};

const checksCaller = (src: string) => /\b(getAuth|requireAuth|requireRole)\(/.test(src);
const mutates = (src: string) => /export const (POST|PATCH|PUT|DELETE)\b/.test(src);

/** Admin endpoints that change nothing permanent (previews, a test email to yourself). */
const ADMIN_NO_AUDIT = new Set(["admin/broadcasts/preview", "admin/broadcasts/test"]);

/** Routes where someone creates content, each must call rateLimit. */
const MUST_LIMIT = [
  "jobs", "jobs/[id]/bids", "conversations", "conversations/[id]/messages", "uploads", "reviews",
  "reviews/[id]/flag", "reviews/[id]/respond", "disputes", "users/[id]/report", "users/[id]/block",
  "workforce", "bookings", "addresses", "provider/portfolio", "provider/services", "favorites",
  "sos", "enquiries", "auth/otp/request", "auth/otp/verify", "account/export", "account/data-request",
  // Money, sign-in power and account changes (security hardening, Dec 2026).
  "provider/topup", "provider/boost", "bids/[id]/accept", "bookings/[id]", "bookings/[id]/payment",
  "account", "account/become-provider", "account/become-customer", "verification/start",
];

/** Routes outside safe() (webhooks, OAuth redirects, health) must carry their own per-address cap. */
const MUST_IP_LIMIT = ["payments/webhook", "verification/webhook", "auth/google/start", "auth/google/callback", "health", "csp-report"];

describe("API security guard rails", () => {
  it("finds the routes", () => {
    expect(all.length).toBeGreaterThan(80);
  });

  it("every route checks the caller unless it is meant to be public", () => {
    const open = all.filter((r) => !checksCaller(r.src) && !PUBLIC[r.name]).map((r) => r.name);
    expect(open).toEqual([]);
  });

  it("public routes on the list still exist (keep the list honest)", () => {
    const names = new Set(all.map((r) => r.name));
    expect(Object.keys(PUBLIC).filter((n) => !names.has(n))).toEqual([]);
  });

  it("cron routes require CRON_SECRET", () => {
    const bad = all.filter((r) => r.name.startsWith("cron/") && !r.src.includes("CRON_SECRET")).map((r) => r.name);
    expect(bad).toEqual([]);
  });

  it("every admin route checks for the admin role", () => {
    const bad = all
      .filter((r) => r.name.startsWith("admin/"))
      .filter((r) => !/requireRole\(req, "admin"\)/.test(r.src) && !/role !== "admin"|!isAdmin\(auth\)/.test(r.src))
      .map((r) => r.name);
    expect(bad).toEqual([]);
  });

  it("every admin route that changes something writes to the audit log", () => {
    const bad = all
      .filter((r) => r.name.startsWith("admin/") && mutates(r.src) && !ADMIN_NO_AUDIT.has(r.name))
      .filter((r) => !r.src.includes("logAdminAction"))
      .map((r) => r.name);
    expect(bad).toEqual([]);
  });

  it("routes where people create things are rate limited", () => {
    const byName = new Map(all.map((r) => [r.name, r.src]));
    const bad = MUST_LIMIT.filter((n) => !byName.get(n)?.includes("rateLimit("));
    expect(bad).toEqual([]);
  });

  it("routes outside safe() have their own per-address limit", () => {
    const byName = new Map(all.map((r) => [r.name, r.src]));
    const bad = MUST_IP_LIMIT.filter((n) => !byName.get(n)?.includes("overIpLimit("));
    expect(bad).toEqual([]);
  });

  it("every route either goes through safe() or has its own per-address limit", () => {
    const bad = all.filter((r) => !r.src.includes("safe(") && !r.src.includes("overIpLimit(")).map((r) => r.name);
    expect(bad).toEqual([]);
  });

  it("dev login can never mint an admin session", () => {
    const src = all.find((r) => r.name === "auth/dev-login")!.src;
    expect(src).toContain('ALLOW_DEV_LOGIN !== "true"');
    expect(src).toMatch(/allowedRoles: UserRole\[\] = \["customer", "provider", "corporate"\]/);
  });

  it("no raw SQL string building with request values", () => {
    // sql.query(text, params) is fine; interpolating req/body/searchParams into the text is not.
    const bad = all
      .filter((r) => /sql\.query\(\s*`[^`]*\$\{\s*(req|body|params|searchParams|q|url)\b/.test(r.src))
      .map((r) => r.name);
    expect(bad).toEqual([]);
  });

  it("only caches responses at the CDN for public routes that never look at the caller", () => {
    const bad = all
      .filter((r) => /edgeCacheSeconds/.test(r.src))
      .filter((r) => !(r.name in PUBLIC) || checksCaller(r.src) || /authorization|cookies\(/i.test(r.src))
      .map((r) => r.name);
    expect(bad).toEqual([]);
  });
});
