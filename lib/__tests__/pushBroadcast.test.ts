import { describe, it, expect, beforeEach, vi } from "vitest";

/** Mass push: the "update" link opens the store. Database and Firebase faked. */
vi.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    if (q.includes("FROM users")) return Promise.resolve([{ id: "11111111-1111-1111-1111-111111111111", push_ok: true }]);
    if (q.includes("INSERT INTO notifications")) return Promise.resolve([{ id: "n1" }]);
    return Promise.resolve([]);
  },
}));
const USER = "11111111-1111-1111-1111-111111111111";
const fcm = vi.hoisted(() => ({ sent: [] as Record<string, unknown>[], phones: ["a", "b"], reached: ["a", "b"] }));
vi.mock("@/lib/fcm", () => ({
  isFcmConfigured: () => true,
  tokensFor: async () => fcm.phones.map((token) => ({ token, user_id: USER })),
  sendToTokens: async (_t: string[], _title: string, _body: string, data: Record<string, unknown>) => (fcm.sent.push(data), fcm.reached),
}));
beforeEach(() => {
  fcm.sent.length = 0;
  fcm.reached = ["a", "b"];
});

const { sendPushBroadcast, pushBroadcastSchema } = await import("../pushBroadcast");

describe("push broadcast links", () => {
  it("'update' sends the store smart link in the push data", async () => {
    const r = await sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "New", body: "Update", link: "update" }));
    expect(r.push_accepted).toBe(1);
    expect(fcm.sent[0]).toEqual({ entity: "update", url: "https://pocketjobs.co/download" });
  });

  it("other links stay in the app (no url)", async () => {
    await sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "Hi", body: "Post", link: "post" }));
    expect(fcm.sent[0]).toEqual({ entity: "post" });
  });

  it("rejects links the app doesn't know", () => {
    expect(() => pushBroadcastSchema.parse({ audience: "all", title: "a", body: "b", link: "https://evil.example" })).toThrow();
  });
});

describe("push broadcast reach count", () => {
  const go = () => sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "a", body: "b" }));

  it("counts people, not phones", async () => {
    expect((await go()).push_accepted).toBe(1);
  });

  it("doesn't count people none of whose phones were reached", async () => {
    fcm.reached = [];
    expect(await go()).toMatchObject({ push_requested: 1, push_accepted: 0 });
  });
});
