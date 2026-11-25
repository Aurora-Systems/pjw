import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * The free-first-wins model: a provider needs ID verification to work, but a balance only once
 * their FREE_WINS commission-free jobs are used up. The DB is faked: each test sets how many
 * non-cancelled bookings the provider has and their verification/balance row.
 */
const state = { bookings: 0, verified: true, balance: 0, inserts: [] as string[] };

vi.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    if (q.includes("FROM bookings")) return Promise.resolve([{ n: state.bookings }]);
    if (q.includes("u.id_verified")) return Promise.resolve([{ balance: state.balance, id_verified: state.verified }]);
    if (q.includes("SELECT balance FROM provider_profiles")) return Promise.resolve([{ balance: state.balance }]);
    if (q.includes("INSERT INTO wallet_transactions")) {
      state.inserts.push(q);
      return Promise.resolve([{ balance: state.balance }]);
    }
    if (q.includes("UPDATE wallet_transactions")) return Promise.resolve([]);
    return Promise.resolve([]);
  },
}));
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const wallet = await import("../wallet");

beforeEach(() => {
  state.bookings = 0;
  state.verified = true;
  state.balance = 0;
  state.inserts = [];
});

describe("workEligibility", () => {
  it("lets a verified new provider with $0 send offers (free wins left)", async () => {
    const e = await wallet.workEligibility("p1");
    expect(e).toMatchObject({ ok: true, reason: null, free_wins_left: wallet.FREE_WINS });
  });

  it("always requires ID verification, even with free wins and a balance", async () => {
    state.verified = false;
    state.balance = 20;
    expect((await wallet.workEligibility("p1")).reason).toBe("unverified");
  });

  it("requires a balance once the free wins are used", async () => {
    state.bookings = wallet.FREE_WINS;
    expect(await wallet.workEligibility("p1")).toMatchObject({ ok: false, reason: "no_balance", free_wins_left: 0 });
    state.balance = 5;
    expect((await wallet.workEligibility("p1")).ok).toBe(true);
  });
});

describe("chargeCommissionOrFree", () => {
  it("records a $0 ledger row for a free win and takes nothing", async () => {
    state.balance = 7;
    const r = await wallet.chargeCommissionOrFree("p1", "00000000-0000-0000-0000-000000000001", 100, "Fix tap");
    expect(r).toEqual({ free: true, balance: 7 });
    expect(state.inserts).toHaveLength(1);
    expect(state.inserts[0]).toContain("'commission', 0");
  });

  it("charges the normal commission after the free wins", async () => {
    state.bookings = wallet.FREE_WINS;
    state.balance = 7;
    const r = await wallet.chargeCommissionOrFree("p1", "00000000-0000-0000-0000-000000000002", 100, "Fix tap");
    expect(r.free).toBe(false);
  });
});
