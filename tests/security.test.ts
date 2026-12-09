import { describe, it, expect, vi, beforeEach } from "vitest";

// A stand-in for the database: each test decides whether it answers or is "down".
const db = vi.hoisted(() => ({ down: false, counts: new Map<string, number>() }));
vi.mock("@/lib/db", () => ({
  sql: async (_strings: TemplateStringsArray, ...values: unknown[]) => {
    if (db.down) throw new Error("fetch failed: database unreachable");
    const bucket = String(values[0]);
    const n = (db.counts.get(bucket) ?? 0) + 1;
    db.counts.set(bucket, n);
    return [{ count: n }];
  },
}));

process.env.JWT_SECRET = "test-secret-for-unit-tests-only-0123456789";

const { rateLimit, resetMemoryLimits, clientIp, isCloudflareEdge } = await import("@/lib/ratelimit");
const { allowedOrigin, withCors, safe, overIpLimit, siteUrl } = await import("@/lib/http");
const { scrub } = await import("@/lib/observability");
const { newOAuthState, readOAuthState } = await import("@/lib/google");

const req = (headers: Record<string, string> = {}, method = "GET", url = "https://pocketjobs.co/api/x") =>
  new Request(url, { method, headers }) as never;

async function status(p: Promise<unknown>): Promise<number | "ok"> {
  try {
    await p;
    return "ok";
  } catch (e) {
    return (e as { status?: number }).status ?? -1;
  }
}

beforeEach(() => {
  db.down = false;
  db.counts.clear();
  resetMemoryLimits();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("rateLimit", () => {
  it("allows up to the limit, then refuses with 429", async () => {
    for (let i = 0; i < 5; i++) expect(await status(rateLimit("t-basic:u1", 5, 60))).toBe("ok");
    expect(await status(rateLimit("t-basic:u1", 5, 60))).toBe(429);
  });

  it("fails CLOSED (503) for sign-in, money and admin limits when the database is down", async () => {
    db.down = true;
    for (const key of ["otp-vrf:email:a@b.co", "topup:u1", "boost:u1", "admin-write:u1", "bid-accept:u1", "account-delete:u1", "payment-booking:u1", "verify-start:u1"]) {
      expect(await status(rateLimit(key, 100, 60))).toBe(503);
    }
  });

  it("never fails OPEN for other limits when the database is down: memory carries on at half", async () => {
    db.down = true;
    for (let i = 0; i < 5; i++) expect(await status(rateLimit("t-degraded:u1", 10, 60))).toBe("ok");
    expect(await status(rateLimit("t-degraded:u1", 10, 60))).toBe(429);
  });

  it("the memory layer refuses even if the shared store says otherwise", async () => {
    for (let i = 0; i < 3; i++) await rateLimit("t-mem:u1", 3, 60);
    db.counts.clear(); // as if the shared counter were reset
    expect(await status(rateLimit("t-mem:u1", 3, 60))).toBe(429);
  });
});

describe("clientIp (Cloudflare in front of Netlify)", () => {
  it("knows Cloudflare edge addresses", () => {
    expect(isCloudflareEdge("172.68.10.1")).toBe(true);
    expect(isCloudflareEdge("2606:4700::1")).toBe(true);
    expect(isCloudflareEdge("41.60.1.2")).toBe(false);
    expect(isCloudflareEdge("not-an-ip")).toBe(false);
  });

  it("trusts cf-connecting-ip only when the connection really came from Cloudflare", () => {
    expect(clientIp(req({ "x-nf-client-connection-ip": "172.68.10.1", "cf-connecting-ip": "41.60.1.2" }))).toBe("41.60.1.2");
    // Someone calling Netlify directly can't pick their address with the header.
    expect(clientIp(req({ "x-nf-client-connection-ip": "203.0.113.9", "cf-connecting-ip": "1.1.1.1" }))).toBe("203.0.113.9");
  });

  it("ignores X-Forwarded-For when Netlify's own header is present", () => {
    expect(clientIp(req({ "x-nf-client-connection-ip": "203.0.113.9", "x-forwarded-for": "9.9.9.9" }))).toBe("203.0.113.9");
  });
});

describe("CORS", () => {
  it("allows only our own origins and the phone apps, never *", () => {
    expect(allowedOrigin("https://pocketjobs.co")).toBe("https://pocketjobs.co");
    expect(allowedOrigin("capacitor://localhost")).toBe("capacitor://localhost");
    expect(allowedOrigin("https://localhost")).toBe("https://localhost");
    expect(allowedOrigin("https://evil.example.com")).toBeNull();
    expect(allowedOrigin("https://pocketjobs.co.evil.com")).toBeNull();
    expect(allowedOrigin(null)).toBeNull();
  });

  it("adds no allow-origin header for a foreign site", () => {
    const res = withCors(new Response("{}"), req({ origin: "https://evil.example.com" }));
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
    const ok = withCors(new Response("{}"), req({ origin: "https://pocketjobs.co" }));
    expect(ok.headers.get("access-control-allow-origin")).toBe("https://pocketjobs.co");
  });
});

describe("safe()", () => {
  it("turns bad-input database errors into 400 and hides other errors' text", async () => {
    const bad = safe(async (_r: Request) => {
      throw Object.assign(new Error('invalid input syntax for type uuid: "abc"'), { code: "22P02" });
    });
    const r1 = await bad(req());
    expect(r1.status).toBe(400);
    expect(await r1.text()).not.toContain("uuid");

    const boom = safe(async (_r: Request) => {
      throw new Error("relation users_secret does not exist");
    });
    const r2 = await boom(req());
    expect(r2.status).toBe(500);
    expect(await r2.text()).not.toContain("users_secret");
  });

  it("applies the default per-address write limit", async () => {
    const h = safe(async (_r: Request) => new Response("ok"));
    const headers = { "x-nf-client-connection-ip": "203.0.113.50" };
    let last = 0;
    for (let i = 0; i < 61; i++) last = (await h(req(headers, "POST"))).status;
    expect(last).toBe(429);
  });

  it("overIpLimit counts per address and name", () => {
    const r = req({ "x-nf-client-connection-ip": "203.0.113.77" });
    for (let i = 0; i < 3; i++) expect(overIpLimit(r, "t", 3)).toBe(false);
    expect(overIpLimit(r, "t", 3)).toBe(true);
    expect(overIpLimit(req({ "x-nf-client-connection-ip": "203.0.113.78" }), "t", 3)).toBe(false);
  });
});

describe("siteUrl", () => {
  it("never comes from the request, and defaults to the real site in production", () => {
    const saved = { url: process.env.APP_PUBLIC_URL, env: process.env.NODE_ENV };
    delete process.env.APP_PUBLIC_URL;
    (process.env as Record<string, string>).NODE_ENV = "production";
    expect(siteUrl()).toBe("https://pocketjobs.co");
    if (saved.url) process.env.APP_PUBLIC_URL = saved.url;
    (process.env as Record<string, string | undefined>).NODE_ENV = saved.env;
  });
});

describe("log scrubbing", () => {
  it("removes tokens, codes and personal details", () => {
    const out = scrub(
      "Bearer abcdefghijklmnop123 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJlLXZhbHVl otp=123456 jane.doe@gmail.com +263 77 123 4567"
    );
    expect(out).not.toContain("abcdefghijklmnop123");
    expect(out).not.toContain("eyJhbGci");
    expect(out).not.toContain("123456");
    expect(out).not.toContain("jane.doe");
    expect(out).toContain("@gmail.com");
    expect(out).not.toContain("123 4567");
  });
});

describe("Google sign-in state", () => {
  it("accepts its own state with the matching browser nonce", () => {
    const { state, nonce } = newOAuthState("customer", "web");
    expect(readOAuthState(state, nonce)?.role).toBe("customer");
  });

  it("rejects a forged, tampered or replayed-elsewhere state", () => {
    const { state, nonce } = newOAuthState("customer", "web");
    expect(readOAuthState(state, "other-browser-nonce")).toBeNull();
    expect(readOAuthState(state, null)).toBeNull();
    const forged = Buffer.from(JSON.stringify({ role: "admin", platform: "web", t: Date.now(), n: nonce })).toString("base64url") + ".AAAA";
    expect(readOAuthState(forged, nonce)).toBeNull();
    expect(readOAuthState(state.slice(0, -2) + "xx", nonce)).toBeNull();
    expect(readOAuthState(null, nonce)).toBeNull();
  });
});
