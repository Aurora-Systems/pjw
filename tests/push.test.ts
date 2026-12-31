import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
import type { MulticastMessage } from "firebase-admin/messaging";

/** Every notification type, from the action that causes it to what is handed to Firebase. */
vi.mock("@neondatabase/serverless", async () => (await import("./helpers/localdb")).neonMock());

const fcm = vi.hoisted(() => ({ sent: [] as unknown[], errors: new Map<string, { code: string; message: string }>() }));
vi.mock("firebase-admin/app", () => ({ cert: (c: unknown) => c, getApps: () => [], initializeApp: () => ({}) }));
vi.mock("firebase-admin/messaging", () => ({
  getMessaging: () => ({
    sendEachForMulticast: async (m: MulticastMessage) => {
      fcm.sent.push(m);
      return { responses: m.tokens.map((t) => (fcm.errors.has(t) ? { success: false, error: fcm.errors.get(t) } : { success: true })) };
    },
  }),
}));
const pay = vi.hoisted(() => ({ tx: {} as Record<string, unknown>, asked: [] as string[] }));
vi.mock("@/lib/pesepay", async (orig) => ({
  ...(await orig<typeof import("@/lib/pesepay")>()),
  checkPayment: async (ref: string) => (pay.asked.push(ref), pay.tx),
}));
const otp = vi.hoisted(() => ({ sends: 0, checks: 0 }));
vi.mock("@/lib/neonauth", () => ({
  sendSignInOtp: async () => void otp.sends++,
  verifySignInOtp: async () => (otp.checks++, null),
}));

process.env.DATABASE_URL = "postgres://local-test";
process.env.JWT_SECRET = "test-secret-for-unit-tests-only-0123456789";
process.env.FIREBASE_CLIENT_EMAIL = "test@test.invalid";
process.env.FIREBASE_PRIVATE_KEY = "test-placeholder";

const { pg, buildSchema } = await import("./helpers/localdb");
const { signToken } = await import("@/lib/auth");
const { resetMemoryLimits } = await import("@/lib/ratelimit");
const { NextRequest } = await import("next/server");

type U = { id: string; token: string; phone: string };
const newToken = () => `fcm-${crypto.randomUUID()}`;

async function user(role: string): Promise<U> {
  const id = crypto.randomUUID();
  await pg.query("INSERT INTO users (id, full_name, email, role, id_verified, phone) VALUES ($1,'Test Person',$2,$3,true,$4)", [
    id, `${id}@example.test`, role, `+2637${crypto.randomInt(1e7, 1e8)}`,
  ]);
  if (role === "provider") {
    await pg.query("INSERT INTO provider_profiles (user_id, balance, hourly_rate, onboarded, available, primary_category) VALUES ($1,50,5,true,true,'plumbing')", [id]);
  }
  const u = { id, token: await signToken({ sub: id, role: role as never, name: "x" }), phone: newToken() };
  await register(u, u.phone);
  return u;
}
async function call(h: unknown, method: string, who: U | null, body?: unknown, params: Record<string, string> = {}, path = "x") {
  const req = new NextRequest(`http://localhost/api/${path}`, {
    method,
    headers: { "content-type": "application/json", ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const res = await (h as (r: unknown, c: unknown) => Promise<Response>)(req, { params: Promise.resolve(params) });
  const text = await res.text();
  let parsed: unknown = text;
  try { parsed = JSON.parse(text); } catch {}
  return { status: res.status, body: parsed as Record<string, { id: string }> };
}
async function register(u: U, token: string) {
  const { POST } = await import("@/app/api/push/devices/route");
  expect((await call(POST, "POST", u, { token, platform: "android" })).status).toBe(200);
}
const pushesTo = (token: string) => (fcm.sent as MulticastMessage[]).filter((m) => m.tokens.includes(token));
const devices = async (u: U) => (await pg.query<{ token: string }>("SELECT token FROM push_devices WHERE user_id=$1 ORDER BY token", [u.id])).rows.map((r) => r.token);

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  await buildSchema();
  await pg.query("INSERT INTO categories (name, slug) VALUES ('Plumbing','plumbing')");
}, 60_000);
beforeEach(() => {
  resetMemoryLimits();
  fcm.sent.length = 0;
  fcm.errors.clear();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("each notification reaches the right phone and says what to open", () => {
  it("new job, bid, bid accepted, booking updates, message, broadcast", async () => {
    const [client, worker, admin] = [await user("customer"), await user("provider"), await user("admin")];

    const jobs = await import("@/app/api/jobs/route");
    const made = await call(jobs.POST, "POST", client, { title: "Fix my tap", category: "plumbing", location: "Marondera" });
    expect(made.status).toBe(201);
    const jobId = made.body.job.id;
    expect(pushesTo(worker.phone)[0]).toMatchObject({ data: { entity: "open-job", id: jobId }, android: { priority: "high", notification: { channelId: "pocketjobs" } } });
    expect(pushesTo(client.phone)).toHaveLength(0);

    const bids = await import("@/app/api/jobs/[id]/bids/route");
    const bid = await call(bids.POST, "POST", worker, { price: 20, message: "I can come today" }, { id: jobId });
    expect(bid.status).toBeLessThan(300);
    expect(pushesTo(client.phone).at(-1)?.data).toEqual({ entity: "job", id: jobId });

    const bidId = (await pg.query<{ id: string }>("SELECT id FROM bids WHERE job_id=$1", [jobId])).rows[0].id;
    const accept = await import("@/app/api/bids/[id]/accept/route");
    expect((await call(accept.POST, "POST", client, {}, { id: bidId })).status).toBeLessThan(300);
    const bookingId = (await pg.query<{ id: string }>("SELECT id FROM bookings WHERE customer_id=$1", [client.id])).rows[0].id;
    expect(pushesTo(worker.phone).some((m) => m.data?.entity === "booking" && m.data.id === bookingId)).toBe(true);

    fcm.sent.length = 0;
    const booking = await import("@/app/api/bookings/[id]/route");
    expect((await call(booking.PATCH, "PATCH", worker, { status: "on_the_way" }, { id: bookingId })).status).toBe(200);
    expect(pushesTo(client.phone).at(-1)?.data).toEqual({ entity: "booking", id: bookingId });

    const convs = await import("@/app/api/conversations/route");
    const conv = await call(convs.POST, "POST", client, { counterparty_id: worker.id });
    const convId = conv.body.conversation.id;
    const msgs = await import("@/app/api/conversations/[id]/messages/route");
    fcm.sent.length = 0;
    expect((await call(msgs.POST, "POST", client, { body: "Are you close?" }, { id: convId })).status).toBeLessThan(300);
    expect(pushesTo(worker.phone).at(-1)?.data).toEqual({ entity: "chat", id: convId });
    expect(pushesTo(client.phone)).toHaveLength(0);

    fcm.sent.length = 0;
    const cast = await import("@/app/api/admin/push/route");
    expect((await call(cast.POST, "POST", worker, { audience: "all", title: "Hi", body: "Hello" })).status).toBe(403);
    expect(fcm.sent).toHaveLength(0);
    const sent = await call(cast.POST, "POST", admin, { audience: "customers", title: "Update", body: "New version", link: "update" });
    expect(sent.status).toBe(200);
    expect(pushesTo(client.phone)[0].data).toMatchObject({ entity: "update", url: expect.stringMatching(/^https:\/\/pocketjobs\.co\/download$/) });
    expect(pushesTo(worker.phone)).toHaveLength(0);
    expect(pushesTo(admin.phone)).toHaveLength(0);
  });
});

describe("whose phone is it", () => {
  it("reaches all of someone's phones; signing out removes only that one", async () => {
    const { sendPush } = await import("@/lib/push");
    const route = await import("@/app/api/push/devices/route");
    const u = await user("customer");
    const second = newToken();
    await register(u, second);
    expect(await sendPush(u.id, "t", "b")).toBe(true);
    expect((fcm.sent[0] as MulticastMessage).tokens.sort()).toEqual([u.phone, second].sort());
    await call(route.DELETE, "DELETE", u, { token: second });
    expect(await devices(u)).toEqual([u.phone]);
  });

  it("a shared phone moves to whoever signs in, and nobody can remove someone else's phone", async () => {
    const route = await import("@/app/api/push/devices/route");
    const [a, b] = [await user("customer"), await user("customer")];
    await call(route.DELETE, "DELETE", b, { token: a.phone });
    expect(await devices(a)).toEqual([a.phone]);
    await register(b, a.phone);
    expect(await devices(a)).toEqual([]);
    expect(await devices(b)).toContain(a.phone);
  });

  it("forgets phones that uninstalled the app, but not when our own key or message is wrong", async () => {
    const { sendPush } = await import("@/lib/push");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const u = await user("customer");
    fcm.errors.set(u.phone, { code: "messaging/mismatched-credential", message: "SenderId mismatch" });
    expect(await sendPush(u.id, "t", "b")).toBe(false);
    fcm.errors.set(u.phone, { code: "messaging/invalid-argument", message: "Invalid value at 'message.android'" });
    await sendPush(u.id, "t", "b");
    expect(await devices(u)).toEqual([u.phone]);
    expect(log).toHaveBeenCalledTimes(2);
    fcm.errors.set(u.phone, { code: "messaging/registration-token-not-registered", message: "gone" });
    await sendPush(u.id, "t", "b");
    expect(await devices(u)).toEqual([]);
    log.mockRestore();
  });
});

describe("Firebase is the only sender", () => {
  it("someone with no registered phone gets no push, and nothing else is contacted even if old keys are still set", async () => {
    const { sendPush } = await import("@/lib/push");
    const { sendPushBroadcast } = await import("@/lib/pushBroadcast");
    vi.stubEnv("ONESIGNAL_APP_ID", "old");
    vi.stubEnv("ONESIGNAL_REST_API_KEY", "old");
    const web = vi.fn();
    vi.stubGlobal("fetch", web);
    const u = await user("corporate");
    await pg.query("DELETE FROM push_devices WHERE user_id=$1", [u.id]);
    expect(await sendPush(u.id, "t", "b")).toBe(false);
    const r = await sendPushBroadcast({ audience: "corporate", title: "t", body: "b", link: "none", dry_run: false });
    expect(r).toMatchObject({ people: 1, in_app: 1, push_accepted: 0 });
    expect(web).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe("Pesepay webhook", () => {
  const hook = async (body: unknown) => call((await import("@/app/api/payments/webhook/route")).POST, "POST", null, body);
  const balance = async (u: U) => Number((await pg.query<{ balance: string }>("SELECT balance FROM provider_profiles WHERE user_id=$1", [u.id])).rows[0].balance);
  async function topup(u: U, amount: number) {
    const ref = `ref-${crypto.randomUUID()}`;
    await pg.query("INSERT INTO payments (user_id, kind, amount, status, reference_number) VALUES ($1,'topup',$2,'pending',$3)", [u.id, amount, ref]);
    return ref;
  }

  it("a forged 'paid' message credits nothing: Pesepay is asked", async () => {
    const u = await user("provider");
    const ref = await topup(u, 20);
    pay.tx = { transactionStatus: "PENDING" };
    await hook({ referenceNumber: ref, transactionStatus: "SUCCESS", amount: 20 });
    expect(pay.asked).toContain(ref);
    expect(await balance(u)).toBe(50);
  });

  it("a real one credits once however often it is repeated; a different amount is held for review", async () => {
    const u = await user("provider");
    const ref = await topup(u, 20);
    pay.tx = { transactionStatus: "SUCCESS", paid: true, amountDetails: { amount: 20, currencyCode: "USD" } };
    await Promise.all([hook({ referenceNumber: ref }), hook({ referenceNumber: ref }), hook({ referenceNumber: ref })]);
    expect(await balance(u)).toBe(70);
    const big = await topup(u, 500);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await hook({ referenceNumber: big });
    log.mockRestore();
    expect(await balance(u)).toBe(70);
    expect((await pg.query("SELECT status FROM payments WHERE reference_number=$1", [big])).rows[0]).toEqual({ status: "review" });
  });
});

describe("emailed sign-in codes", () => {
  it("5 codes per address and 10 guesses, then 429", async () => {
    const ask = (await import("@/app/api/auth/otp/request/route")).POST;
    const guess = (await import("@/app/api/auth/otp/verify/route")).POST;
    const email = `${crypto.randomUUID()}@example.test`;
    const asked: number[] = [];
    for (let i = 0; i < 6; i++) asked.push((await call(ask, "POST", null, { email })).status);
    expect(asked).toEqual([200, 200, 200, 200, 200, 429]);
    const guessed: number[] = [];
    for (let i = 0; i < 11; i++) guessed.push((await call(guess, "POST", null, { email, otp: String(100000 + i) })).status);
    expect(guessed).toEqual([...Array(10).fill(401), 429]);
    expect(otp).toEqual({ sends: 5, checks: 10 });
  });
});
