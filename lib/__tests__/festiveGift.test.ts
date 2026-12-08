import { describe, it, expect, beforeEach, vi } from "vitest";

/**
 * The Christmas present: one per provider per season, adding commission-free jobs on top of
 * FREE_WINS. The DB is faked.
 */
const state = { gifts: 0 as number | Error, bookings: 0 };

vi.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    if (q.includes("FROM festive_gifts")) return state.gifts instanceof Error ? Promise.reject(state.gifts) : Promise.resolve([{ n: state.gifts }]);
    if (q.includes("FROM bookings")) return Promise.resolve([{ n: state.bookings }]);
    return Promise.resolve([]);
  },
}));
vi.mock("@/lib/notify", () => ({ notify: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const { giftSeason } = await import("../festiveGift");
const wallet = await import("../wallet");

beforeEach(() => {
  state.gifts = 0;
  state.bookings = 0;
});

describe("giftSeason", () => {
  it("is open from 1 December to 6 January, Harare time", () => {
    expect(giftSeason(new Date("2026-12-01T00:30:00+02:00"))).toBe("xmas-2026");
    expect(giftSeason(new Date("2026-12-25T12:00:00Z"))).toBe("xmas-2026");
    expect(giftSeason(new Date("2027-01-06T23:30:00+02:00"))).toBe("xmas-2026");
  });
  it("is closed the rest of the year", () => {
    expect(giftSeason(new Date("2026-11-30T23:30:00+02:00"))).toBeNull();
    expect(giftSeason(new Date("2027-01-07T00:30:00+02:00"))).toBeNull();
    expect(giftSeason(new Date("2026-07-01T12:00:00Z"))).toBeNull();
  });
});

describe("free jobs with a present", () => {
  it("adds the present's free job to the usual ones", async () => {
    state.gifts = 1;
    state.bookings = wallet.FREE_WINS;
    expect(await wallet.freeWinsTotal("p1")).toBe(wallet.FREE_WINS + 1);
    expect(await wallet.freeWinsLeft("p1")).toBe(1);
  });
  it("still works before the table exists (no extra free jobs)", async () => {
    state.gifts = new Error('relation "festive_gifts" does not exist');
    expect(await wallet.freeWinsTotal("p1")).toBe(wallet.FREE_WINS);
  });
});
