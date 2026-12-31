import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";

vi.mock("@neondatabase/serverless", async () => (await import("./helpers/localdb")).neonMock());
const deleted = vi.hoisted(() => [] as string[]);
vi.mock("@/lib/r2", async (orig) => ({
  ...(await orig<typeof import("@/lib/r2")>()),
  deleteObject: async (key: string) => void deleted.push(key),
}));

process.env.DATABASE_URL = "postgres://local-test";
process.env.JWT_SECRET = "test-secret-for-unit-tests-only-0123456789";
process.env.R2_PUBLIC_BASE_URL = "https://cdn.test.invalid";
process.env.CRON_SECRET = "cron-test-secret";

const { pg, buildSchema } = await import("./helpers/localdb");
const { signToken } = await import("@/lib/auth");
const { resetMemoryLimits } = await import("@/lib/ratelimit");

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: never, ctx: Ctx) => Promise<Response>;
type U = { id: string; token: string };

async function user(role: string, extra: { balance?: number; verified?: boolean } = {}): Promise<U> {
  const id = crypto.randomUUID();
  await pg.query("INSERT INTO users (id, full_name, email, role, id_verified, phone) VALUES ($1,$2,$3,$4,$5,$6)", [
    id, `User ${id.slice(0, 4)}`, `${id}@example.test`, role, extra.verified ?? true, `+2637${crypto.randomInt(1e7, 1e8)}`,
  ]);
  if (role === "provider") {
    await pg.query("INSERT INTO provider_profiles (user_id, balance, hourly_rate, onboarded) VALUES ($1,$2,5,true)", [id, extra.balance ?? 0]);
  }
  return { id, token: await signToken({ sub: id, role: role as never, name: "x" }) };
}

const url = (path: string) => `http://localhost/api/${path}`;
async function call(h: unknown, method: string, who: U | null, body?: unknown, params: Record<string, string> = {}, path = "x") {
  const { NextRequest } = await import("next/server");
  const req = new NextRequest(url(path), {
    method,
    headers: { "content-type": "application/json", ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const res = await (h as Handler)(req as never, { params: Promise.resolve(params) });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as Record<string, never> };
}
const balance = async (u: U) => Number((await pg.query<{ balance: string }>("SELECT balance FROM provider_profiles WHERE user_id=$1", [u.id])).rows[0].balance);
const one = async <T>(q: string, p: unknown[] = []) => (await pg.query<T>(q, p)).rows[0];

async function job(owner: U, title = "Fix tap") {
  return (await one<{ id: string }>("INSERT INTO jobs (customer_id, title, category, location, lat, lng) VALUES ($1,$2,'plumbing','1 Secret St, Marondera',-18.1851234,31.5512345) RETURNING id", [owner.id, title])).id;
}
async function booking(c: U, p: U, status = "confirmed", total = 20) {
  return (await one<{ id: string }>("INSERT INTO bookings (customer_id, provider_id, service, status, total, address) VALUES ($1,$2,'Clean',$3,$4,'1 Secret St') RETURNING id", [c.id, p.id, status, total])).id;
}
/** Use up the free jobs so the next hire is charged. */
async function useFreeWins(p: U) {
  const c = await user("customer");
  for (let i = 0; i < 3; i++) await booking(c, p, "completed");
}

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  await buildSchema();
  await pg.query("INSERT INTO categories (name, slug) VALUES ('Plumbing','plumbing')");
}, 60_000);
beforeEach(() => {
  resetMemoryLimits();
  deleted.length = 0;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const bookings = await import("@/app/api/bookings/route");
const bookingId = await import("@/app/api/bookings/[id]/route");
const jobId = await import("@/app/api/jobs/[id]/route");
const bids = await import("@/app/api/jobs/[id]/bids/route");
const accept = await import("@/app/api/bids/[id]/accept/route");

describe("reading someone else's things", () => {
  it("bookings, chats, notifications, addresses and payments are refused or empty", async () => {
    const [c, p, thief] = [await user("customer"), await user("provider"), await user("customer")];
    const b = await booking(c, p);
    const convo = (await one<{ id: string }>("INSERT INTO conversations (customer_id, provider_id) VALUES ($1,$2) RETURNING id", [c.id, p.id])).id;
    await pg.query("INSERT INTO messages (conversation_id, sender_id, body) VALUES ($1,$2,'private')", [convo, c.id]);
    await pg.query("INSERT INTO notifications (user_id, type, title, body) VALUES ($1,'jobs','t','secret')", [c.id]);
    const addr = (await one<{ id: string }>("INSERT INTO saved_addresses (user_id, address) VALUES ($1,'home') RETURNING id", [c.id])).id;
    await pg.query("INSERT INTO payments (user_id, kind, reference_number, amount, currency, status) VALUES ($1,'topup','REF-1',5,'USD','pending')", [p.id]);

    expect((await call(bookingId.GET, "GET", thief, undefined, { id: b })).status).toBe(404);
    expect((await call(bookingId.PATCH, "PATCH", thief, { status: "cancelled" }, { id: b })).status).toBe(404);
    expect((await call(bookings.GET, "GET", thief)).body.bookings).toEqual([]);
    const msgs = await import("@/app/api/conversations/[id]/messages/route");
    expect([403, 404]).toContain((await call(msgs.GET, "GET", thief, undefined, { id: convo })).status);
    expect([403, 404]).toContain((await call(msgs.POST, "POST", thief, { body: "hi" }, { id: convo })).status);
    const notes = await import("@/app/api/notifications/route");
    expect(JSON.stringify((await call(notes.GET, "GET", thief)).body)).not.toContain("secret");
    const addresses = await import("@/app/api/addresses/[id]/route");
    await call(addresses.DELETE, "DELETE", thief, undefined, { id: addr });
    expect(await one("SELECT 1 AS n FROM saved_addresses WHERE id=$1", [addr])).toBeTruthy();
    const pay = await import("@/app/api/payments/status/route");
    expect((await call(pay.GET, "GET", thief, undefined, {}, "payments/status?reference=REF-1")).status).toBe(404);
  });

  it("someone not signed in gets 401 from every personal list", async () => {
    for (const m of [bookings, await import("@/app/api/notifications/route"), await import("@/app/api/conversations/route"), await import("@/app/api/addresses/route"), await import("@/app/api/provider/wallet/route")]) {
      expect((await call(m.GET, "GET", null)).status).toBe(401);
    }
  });

  it("a stranger can't hire on, or cancel, a job that isn't theirs", async () => {
    const [c, p, thief] = [await user("customer"), await user("provider"), await user("customer")];
    const j = await job(c);
    const bid = (await one<{ id: string }>("INSERT INTO bids (job_id, provider_id, price) VALUES ($1,$2,10) RETURNING id", [j, p.id])).id;
    expect((await call(accept.POST, "POST", thief, undefined, { id: bid })).status).toBe(403);
    expect((await call(jobId.PATCH, "PATCH", thief, { status: "cancelled" }, { id: j })).status).toBe(409);
  });

  it("someone not signed in sees no personal details on a job (SEC-1)", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    const j = await job(c);
    await pg.query("INSERT INTO bids (job_id, provider_id, price, message) VALUES ($1,$2,10,'call me')", [j, p.id]);
    const out = JSON.stringify((await call(jobId.GET, "GET", null, undefined, { id: j })).body);
    expect(out).not.toContain("Secret St");
    expect(out).not.toContain("call me");
    expect(out).not.toContain(p.id);
    expect(out).not.toContain(c.id);
    const owner = JSON.stringify((await call(jobId.GET, "GET", c, undefined, { id: j })).body);
    expect(owner).toContain("Secret St");
    expect(owner).toContain("call me");
  });
});

describe("direct booking", () => {
  it("a 'NaN' price can't poison the worker's wallet", async () => {
    const [c, p] = [await user("customer"), await user("provider", { balance: 10 })];
    await useFreeWins(p);
    const r = await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean", total: "NaN" });
    const { chargeWallet } = await import("@/lib/wallet");
    if (process.env.SHOW_PROOF) console.info("PROOF balance", await balance(p), "can spend $9999:", (await chargeWallet(p.id, 9999, "boost", "x")).ok);
    expect(r.status).toBe(400);
    expect(await balance(p)).toBe(10);
  });

  it("a worker can't set a 'NaN' or negative hourly rate", async () => {
    const [c, p] = [await user("customer"), await user("provider", { balance: 10 })];
    await useFreeWins(p);
    const profile = await import("@/app/api/provider/profile/route");
    expect((await call(profile.PATCH, "PATCH", p, { hourly_rate: "NaN" })).status).toBe(400);
    expect((await call(profile.PATCH, "PATCH", p, { hourly_rate: -5 })).status).toBe(400);
    await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean", total: 20 });
    expect(await balance(p)).toBe(8);
  });

  it("refuses a negative or absurd price, a bad date, an off-map pin and endless text", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    const base = { provider_id: p.id, service: "Clean" };
    for (const bad of [{ total: -1 }, { total: 1e9 }, { scheduled_at: "not a date" }, { lat: 999, lng: 0 }, { notes: "x".repeat(20_000) }, { service: "x".repeat(5_000) }, { provider_id: "nope" }]) {
      expect((await call(bookings.POST, "POST", c, { ...base, ...bad })).status, JSON.stringify(bad).slice(0, 60)).toBe(400);
    }
  });

  it("still accepts what the released apps send", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    const r = await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean", scheduled_at: new Date().toISOString(), address: "1 St", notes: "", total: 25, payment_method: "cash", lat: -17.8, lng: 31, idempotency_key: "k-ok" });
    expect(r.status).toBe(201);
    const nulls = await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean", scheduled_at: null, address: null, notes: null, total: null, payment_method: null, lat: null, lng: null });
    expect(nulls.status).toBe(201);
  });

  it("you can't book yourself (self-reviews)", async () => {
    const p = await user("provider");
    expect((await call(bookings.POST, "POST", p, { provider_id: p.id, service: "Clean" })).status).toBe(403);
  });

  it("a blocked client can't book the worker who blocked them", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    await pg.query("INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1,$2)", [p.id, c.id]);
    expect((await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean" })).status).toBe(403);
  });

  it("a banned or deleted worker can't be booked", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    await pg.query("UPDATE users SET deleted_at = now() WHERE id=$1", [p.id]);
    expect((await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean" })).status).toBe(404);
  });

  it("reusing someone else's idempotency key never returns their booking", async () => {
    const [c, p, thief] = [await user("customer"), await user("provider"), await user("customer")];
    await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean", address: "1 Secret St", idempotency_key: "shared-key" });
    const r = await call(bookings.POST, "POST", thief, { provider_id: p.id, service: "Clean", idempotency_key: "shared-key" });
    expect(JSON.stringify(r.body)).not.toContain("Secret St");
  });

  it("the worker's 'New booking' notification opens the booking", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    const r = await call(bookings.POST, "POST", c, { provider_id: p.id, service: "Clean" });
    const n = await one<{ data: { entity: string; id: string } }>("SELECT data FROM notifications WHERE user_id=$1", [p.id]);
    expect(n.data).toEqual({ entity: "booking", id: (r.body.booking as { id: string }).id });
  });
});

describe("offers and hiring", () => {
  it("you can't bid on your own job (SEC-5), with a bad price (SEC-4), or as a client", async () => {
    const [c, p] = [await user("customer"), await user("provider")];
    const own = await job(p);
    expect((await call(bids.POST, "POST", p, { price: 5 }, { id: own })).status).toBe(403);
    const j = await job(c);
    for (const price of [0, -5, "NaN", 1e9, null]) expect((await call(bids.POST, "POST", p, { price }, { id: j })).status).toBe(400);
    expect((await call(bids.POST, "POST", c, { price: 5 }, { id: j })).status).toBe(403);
  });

  it("an offer that was just accepted can't have its price rewritten by a request already in flight", async () => {
    const [c, p] = [await user("customer"), await user("provider", { balance: 50 })];
    const j = await job(c);
    await pg.query("UPDATE jobs SET workers_needed = 2 WHERE id=$1", [j]);
    const bid = (await call(bids.POST, "POST", p, { price: 100 }, { id: j })).body.bid as { id: string };
    // Whichever way the two requests interleave, the accepted offer must match the booking.
    await Promise.all([
      call(bids.POST, "POST", p, { price: 1 }, { id: j }),
      call(accept.POST, "POST", c, undefined, { id: bid.id }),
      call(bids.POST, "POST", p, { price: 2 }, { id: j }),
    ]);
    // The accept may be refused because the price moved under it; the client then looks again.
    await call(accept.POST, "POST", c, undefined, { id: bid.id });
    const row = await one<{ price: string; total: string }>("SELECT b.price, k.total FROM bids b JOIN bookings k ON k.job_id=b.job_id AND k.provider_id=b.provider_id WHERE b.id=$1", [bid.id]);
    expect(Number(row.price)).toBe(Number(row.total));
  });

  it("two 'accept' taps at once make one booking and one commission", async () => {
    const [c, p] = [await user("customer"), await user("provider", { balance: 50 })];
    await useFreeWins(p);
    const j = await job(c);
    const bid = (await call(bids.POST, "POST", p, { price: 100 }, { id: j })).body.bid as { id: string };
    const r = await Promise.all([1, 2, 3].map(() => call(accept.POST, "POST", c, undefined, { id: bid.id })));
    expect(r.filter((x) => x.status === 201)).toHaveLength(1);
    expect(await balance(p)).toBe(40);
  });
});

describe("money", () => {
  it("the same top-up credited many times at once only counts once", async () => {
    const p = await user("provider");
    const { creditTopup } = await import("@/lib/wallet");
    await Promise.all(Array.from({ length: 8 }, () => creditTopup(p.id, 10, "DUP-REF")));
    expect(await balance(p)).toBe(10);
  });

  it("spending at the same time can't overdraw the wallet", async () => {
    const p = await user("provider", { balance: 2 });
    const { chargeWallet } = await import("@/lib/wallet");
    const r = await Promise.all(Array.from({ length: 6 }, () => chargeWallet(p.id, 0.5, "boost", "x")));
    expect(r.filter((x) => x.ok)).toHaveLength(4);
    expect(await balance(p)).toBe(0);
  });

  it("the ledger can't be edited or deleted", async () => {
    const p = await user("provider");
    await pg.query("INSERT INTO wallet_transactions (provider_id, type, amount, balance_after) VALUES ($1,'topup',5,5)", [p.id]);
    await expect(pg.query("DELETE FROM wallet_transactions")).rejects.toThrow(/append-only/);
    await expect(pg.query("UPDATE wallet_transactions SET amount = 999")).rejects.toThrow(/append-only/);
  });
});

describe("files", () => {
  it("removing a portfolio photo never deletes a file someone else is using", async () => {
    const [victim, thief] = [await user("customer"), await user("provider")];
    const avatar = "https://cdn.test.invalid/uploads/avatar/victim.jpg";
    await pg.query("UPDATE users SET avatar_url=$1 WHERE id=$2", [avatar, victim.id]);
    const list = await import("@/app/api/provider/portfolio/route");
    const item = await import("@/app/api/provider/portfolio/[id]/route");
    const added = (await call(list.POST, "POST", thief, { url: avatar })).body.item as { id: string } | undefined;
    if (added) await call(item.DELETE, "DELETE", thief, undefined, { id: added.id });
    expect(deleted).toEqual([]);
    // Your own unused photo is still cleaned up.
    const mine = (await call(list.POST, "POST", thief, { url: "https://cdn.test.invalid/uploads/portfolio/mine.jpg" })).body.item as { id: string };
    await call(item.DELETE, "DELETE", thief, undefined, { id: mine.id });
    expect(deleted).toEqual(["uploads/portfolio/mine.jpg"]);
  });
});

describe("admin and sign-in", () => {
  it("no admin route lets in a customer, worker, company or stranger", async () => {
    const people = [null, await user("customer"), await user("provider"), await user("corporate")];
    const { readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : n === "route.ts" ? [join(d, n)] : []));
    const id = crypto.randomUUID();
    let checked = 0;
    for (const f of walk(join(process.cwd(), "app/api/admin"))) {
      const mod = (await import(/* @vite-ignore */ f)) as Record<string, unknown>;
      for (const m of ["GET", "POST", "PATCH", "PUT", "DELETE"]) {
        if (!mod[m]) continue;
        for (const who of people) {
          resetMemoryLimits(); // the per-minute cap would otherwise answer first
          const r = await call(mod[m], m, who, m === "GET" ? undefined : {}, { id, userId: id });
          expect([401, 403], `${m} ${f}`).toContain(r.status);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("a banned, deleted or signed-out-everywhere account is refused at once; an old token expires", async () => {
    const u = await user("customer");
    expect((await call(bookings.GET, "GET", u)).status).toBe(200);
    const { banUser } = await import("@/lib/auth");
    await banUser(u.id, true);
    expect((await call(bookings.GET, "GET", u)).status).toBe(401);
    await banUser(u.id, false);
    expect((await call(bookings.GET, "GET", u)).status).toBe(401); // the old token stays dead
    const v = await user("customer");
    const old = { ...v, token: await signToken({ sub: v.id, role: "customer", name: "x" }, { ttl: "-1s" } as never) };
    expect((await call(bookings.GET, "GET", old)).status).toBe(401);
  });

  it("dev sign-in is off unless switched on, never in production, and never opens an admin account", async () => {
    const dev = await import("@/app/api/auth/dev-login/route");
    const admin = await user("admin");
    const email = `${admin.id}@example.test`;
    delete process.env.ALLOW_DEV_LOGIN;
    expect((await call(dev.POST, "POST", null, { email: "a@example.test" })).status).toBe(404);
    process.env.ALLOW_DEV_LOGIN = "true";
    expect((await call(dev.POST, "POST", null, { email })).status).toBe(403);
    vi.stubEnv("NODE_ENV", "production");
    expect((await call(dev.POST, "POST", null, { email: "a@example.test" })).status).toBe(404);
    vi.unstubAllEnvs();
    delete process.env.ALLOW_DEV_LOGIN;
  });
});

describe("errors and input", () => {
  it("database errors never reach the caller", async () => {
    const p = await user("provider");
    const c = await user("customer");
    const profile = await import("@/app/api/provider/profile/route");
    const services = await import("@/app/api/provider/services/route");
    const account = await import("@/app/api/account/route");
    const workforce = await import("@/app/api/workforce/route");
    const blocks = await import("@/app/api/provider/blocks/route");
    const corp = await user("corporate");
    const out = [
      await call(profile.PATCH, "PATCH", p, { years_experience: "abc" }),
      await call(services.POST, "POST", p, { title: "x", rate: "abc" }),
      await call(services.POST, "POST", p, { title: "x", rate: "NaN" }),
      await call(account.PATCH, "PATCH", c, { full_name: { a: 1 } }),
      await call(account.PATCH, "PATCH", c, { full_name: "x".repeat(50_000) }),
      await call(workforce.POST, "POST", corp, { role_skill: "Cleaner", headcount: "NaN" }),
      await call(workforce.POST, "POST", corp, { role_skill: "Cleaner", headcount: -4 }),
      await call(blocks.POST, "POST", p, { start_at: "x", end_at: "y" }),
      await call(bookingId.GET, "GET", c, undefined, { id: "not-an-id" }),
      await call(jobId.GET, "GET", c, undefined, { id: "' OR 1=1 --" }),
    ];
    for (const [i, r] of out.entries()) {
      expect(r.status, `case ${i}`).toBeLessThan(500);
      expect(r.status, `case ${i}`).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(r.body), `case ${i}`).not.toMatch(/syntax|column|relation|constraint/i);
    }
  });

  it("deleting an account also stops its phones getting notifications", async () => {
    const u = await user("customer");
    await pg.query("INSERT INTO push_devices (token, user_id) VALUES ($1,$2)", ["tok-" + u.id, u.id]);
    const account = await import("@/app/api/account/route");
    expect((await call(account.DELETE, "DELETE", u)).status).toBe(200);
    expect(await one("SELECT 1 AS n FROM push_devices WHERE user_id=$1", [u.id])).toBeUndefined();
  });

  it("a chat can't be tied to a job that has nothing to do with the two people", async () => {
    const [c, p, other] = [await user("customer"), await user("provider"), await user("customer")];
    await booking(c, p);
    const theirs = await job(other, "Private title");
    const convos = await import("@/app/api/conversations/route");
    expect((await call(convos.POST, "POST", c, { counterparty_id: p.id, job_id: theirs })).status).toBe(403);
    expect(JSON.stringify((await call(convos.GET, "GET", c)).body)).not.toContain("Private title");
  });

  it("scheduled jobs need the secret", async () => {
    const cron = await import("@/app/api/cron/reconcile-payments/route");
    expect((await call(cron.GET, "GET", null)).status).toBe(403);
    expect((await call(cron.GET, "GET", null, undefined, {}, "cron?key=wrong")).status).toBe(403);
    expect((await call(cron.GET, "GET", null, undefined, {}, "cron?key=cron-test-secret")).status).toBe(200);
  });
});
