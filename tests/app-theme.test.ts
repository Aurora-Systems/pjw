import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";

vi.mock("@neondatabase/serverless", async () => (await import("./helpers/localdb")).neonMock());
process.env.DATABASE_URL = "postgres://local-test";
process.env.JWT_SECRET = "test-secret-for-unit-tests-only-0123456789";

const { pg, buildSchema } = await import("./helpers/localdb");
const { NextRequest } = await import("next/server");
const { signToken } = await import("@/lib/auth");
const { resetMemoryLimits } = await import("@/lib/ratelimit");
const { activeTheme } = await import("@/lib/appTheme");
const pub = await import("@/app/api/app-theme/route");
const adm = await import("@/app/api/admin/app-theme/route");

const END = "2027-03-31T21:59:00.000Z"; // 31 March 2027 23:59 in Harare (UTC+2)
const inDays = (n: number) => new Date(Date.now() + n * 86400_000).toISOString();

async function as(role: string | null) {
  if (!role) return "";
  const id = crypto.randomUUID();
  await pg.query("INSERT INTO users (id, full_name, role) VALUES ($1,'T',$2)", [id, role]);
  return `Bearer ${await signToken({ sub: id, role: role as never, name: "T" })}`;
}
const getPublic = async () => {
  const r = await pub.GET();
  return { status: r.status, cache: r.headers.get("cache-control"), body: await r.json() };
};
async function put(token: string, body: unknown) {
  const r = await adm.PUT(new NextRequest("http://localhost/api/admin/app-theme", { method: "PUT", headers: { "content-type": "application/json", authorization: token }, body: JSON.stringify(body) }));
  return { status: r.status, body: await r.json() };
}

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  await buildSchema();
}, 60_000);
beforeEach(() => {
  resetMemoryLimits();
  vi.useRealTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("theme dates", () => {
  const s = { theme: "fireworks" as const, starts_at: "2026-12-31T00:00:00Z", ends_at: END };
  it("shows from the start until exactly 23:59 Harare time on the last day", () => {
    expect(activeTheme(s, new Date("2026-12-30T23:59:59Z")).theme).toBe("none");
    expect(activeTheme(s, new Date("2026-12-31T00:00:00Z")).theme).toBe("fireworks");
    expect(activeTheme(s, new Date("2027-03-31T23:58:59+02:00")).theme).toBe("fireworks");
    expect(activeTheme(s, new Date("2027-03-31T23:59:00+02:00"))).toEqual({ theme: "none", ends_at: null });
  });
  it("shows nothing without a setting or an end date", () => {
    expect(activeTheme(null).theme).toBe("none");
    expect(activeTheme({ ...s, ends_at: null }).theme).toBe("none");
  });
});

describe("GET /api/app-theme", () => {
  it("starts as fireworks until 31 March 2027, uncached, with nothing extra in it", async () => {
    const r = await getPublic();
    expect(r.body).toEqual({ theme: "fireworks", ends_at: END });
    expect(r.cache).toBe("no-store");
  });
  it("running the deploy step again keeps the admin's choice", async () => {
    await put(await as("admin"), { theme: "none" });
    await import("../scripts/build-migrate.mjs?again" as string);
    expect((await getPublic()).body).toEqual({ theme: "none", ends_at: null });
  });
  it("turns itself off at the end date", async () => {
    await put(await as("admin"), { theme: "fireworks", ends_at: END });
    vi.useFakeTimers({ now: new Date(END), toFake: ["Date"] });
    expect((await getPublic()).body.theme).toBe("none");
  });
  it("answers 'none' when the table doesn't exist yet, and an error (not 'none') when the database is down", async () => {
    await pg.exec("ALTER TABLE app_theme RENAME TO app_theme_x");
    expect((await getPublic()).body).toEqual({ theme: "none", ends_at: null });
    await pg.exec("CREATE VIEW app_theme AS SELECT 1/0 AS theme, now() AS starts_at, now() AS ends_at, 1 AS id");
    expect((await getPublic()).status).toBe(500);
    await pg.exec("DROP VIEW app_theme; ALTER TABLE app_theme_x RENAME TO app_theme");
  });
});

describe("changing the theme", () => {
  it("only an admin can", async () => {
    const before = (await getPublic()).body;
    expect((await put("", { theme: "christmas", ends_at: inDays(5) })).status).toBe(401);
    for (const role of ["customer", "provider", "corporate"]) expect((await put(await as(role), { theme: "christmas", ends_at: inDays(5) })).status).toBe(403);
    expect((await getPublic()).body).toEqual(before);
  });
  it("a token claiming to be admin doesn't help: the role comes from the database", async () => {
    const id = crypto.randomUUID();
    await pg.query("INSERT INTO users (id, full_name, role) VALUES ($1,'T','customer')", [id]);
    const forged = `Bearer ${await signToken({ sub: id, role: "admin", name: "T" })}`;
    expect((await put(forged, { theme: "none" })).status).toBe(403);
  });
  it("switches live and is written to the audit log", async () => {
    const ends_at = inDays(10);
    expect((await put(await as("admin"), { theme: "christmas", ends_at })).status).toBe(200);
    expect((await getPublic()).body).toEqual({ theme: "christmas", ends_at });
    const { rows } = await pg.query<{ detail: { to: { theme: string } } }>("SELECT detail FROM admin_actions WHERE action='app.theme' ORDER BY created_at DESC LIMIT 1");
    expect(rows[0].detail.to.theme).toBe("christmas");
  });
  it("refuses bad input", async () => {
    const token = await as("admin");
    for (const bad of [
      {}, { theme: "easter", ends_at: inDays(3) }, { theme: "fireworks" }, { theme: "fireworks", ends_at: "soon" },
      { theme: "fireworks", ends_at: inDays(-1) }, { theme: "fireworks", ends_at: inDays(900) },
      { theme: "fireworks", starts_at: inDays(5), ends_at: inDays(4) }, { theme: "none", extra: 1 },
    ]) expect((await put(token, bad)).status, JSON.stringify(bad)).toBe(400);
  });
});

describe("Christmas presents already opened", () => {
  it("keep their free jobs whatever the theme is", async () => {
    const id = crypto.randomUUID();
    await pg.query("INSERT INTO users (id, full_name, role) VALUES ($1,'P','provider')", [id]);
    await pg.query("INSERT INTO provider_profiles (user_id) VALUES ($1)", [id]);
    await pg.query("INSERT INTO festive_gifts (user_id, season) VALUES ($1,'xmas-2026')", [id]);
    const { freeWinsLeft } = await import("@/lib/wallet");
    const admin = await as("admin");
    for (const t of [{ theme: "none" }, { theme: "fireworks", ends_at: inDays(3) }, { theme: "christmas", ends_at: inDays(3) }]) {
      await put(admin, t);
      expect(await freeWinsLeft(id)).toBe(4);
    }
    vi.useFakeTimers({ now: new Date("2027-08-01"), toFake: ["Date"] });
    expect(await freeWinsLeft(id)).toBe(4);
  });
});
