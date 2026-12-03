import { describe, it, expect, beforeEach, vi } from "vitest";

/** The sign-up risk check behind automatic worker approval. The DB is faked per test. */
const state: { user: Record<string, unknown> | null; bannedPhone: boolean; bannedEmails: string[] } = { user: null, bannedPhone: false, bannedEmails: [] };

vi.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    if (q.includes("FROM users u WHERE u.id")) return Promise.resolve(state.user ? [state.user] : []);
    if (q.includes("WHERE phone =")) return Promise.resolve(state.bannedPhone ? [{ 1: 1 }] : []);
    if (q.includes("split_part")) return Promise.resolve(state.bannedEmails.map((email) => ({ email })));
    return Promise.resolve([]);
  },
}));

const { assessSignup } = await import("../risk");
const person = (over: Record<string, unknown> = {}) => ({ full_name: "Tendai Chikwanha", email: "tendai.c@gmail.com", phone: null, didit_status: null, deleted_at: null, ...over });

beforeEach(() => {
  state.user = person();
  state.bannedPhone = false;
  state.bannedEmails = [];
});

describe("assessSignup", () => {
  it("approves an ordinary sign-up", async () => {
    expect(await assessSignup("u1")).toEqual({ ok: true, reasons: [] });
  });
  it("accepts Shona and Ndebele names and non-Latin letters", async () => {
    state.user = person({ full_name: "Nkosinathi Ndlovu" });
    expect((await assessSignup("u1")).ok).toBe(true);
  });
  it("holds throwaway inboxes", async () => {
    state.user = person({ email: "abc@mailinator.com" });
    expect((await assessSignup("u1")).reasons[0]).toMatch(/Throwaway email/);
  });
  it("holds fake-looking names", async () => {
    for (const n of ["xkcdqwrtz", "test user", "aaaaaa", "John123", "x"]) {
      state.user = person({ full_name: n });
      expect((await assessSignup("u1")).ok, n).toBe(false);
    }
  });
  it("holds random-number email addresses", async () => {
    state.user = person({ email: "839201847562kk@gmail.com" });
    expect((await assessSignup("u1")).ok).toBe(false);
  });
  it("holds many sign-ups from one connection, but not a few", async () => {
    expect((await assessSignup("u1", 3)).ok).toBe(true);
    expect((await assessSignup("u1", 4)).reasons.join()).toMatch(/same connection/);
  });
  it("holds a failed ID check, a banned phone and a banned inbox (dots and +tags ignored)", async () => {
    state.user = person({ didit_status: "Declined" });
    expect((await assessSignup("u1")).reasons).toContain("Failed the ID check");
    state.user = person({ phone: "0772123456" });
    state.bannedPhone = true;
    expect((await assessSignup("u1")).reasons).toContain("Phone number matches a banned account");
    state.bannedPhone = false;
    state.user = person({ email: "t.endai+work@gmail.com" });
    state.bannedEmails = ["tendai@gmail.com"];
    expect((await assessSignup("u1")).reasons).toContain("Email matches a banned account");
  });
});
