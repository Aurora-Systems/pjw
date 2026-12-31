import { describe, it, expect, beforeEach, vi } from "vitest";

/** Mass push: the "update" link opens the store (OneSignal `url`), so it works in old app builds. DB faked. */
vi.mock("@/lib/db", () => ({
  sql: (strings: TemplateStringsArray) => {
    const q = strings.join("?");
    if (q.includes("FROM users")) return Promise.resolve([{ id: "11111111-1111-1111-1111-111111111111", push_ok: true }]);
    if (q.includes("INSERT INTO notifications")) return Promise.resolve([{ id: "n1" }]);
    return Promise.resolve([]);
  },
}));
vi.mock("@/lib/push", () => ({ isPushConfigured: () => true, isOneSignalConfigured: () => true }));
// Nobody has a Firebase phone in these tests, so everyone goes the OneSignal (older app) route.
vi.mock("@/lib/fcm", () => ({ isFcmConfigured: () => false, sendToTokens: async () => [], tokensFor: async () => [] }));

const sent: Record<string, unknown>[] = [];
beforeEach(() => {
  sent.length = 0;
  process.env.ONESIGNAL_APP_ID = "app";
  process.env.ONESIGNAL_REST_API_KEY = "key";
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ id: "x" }), { status: 200 });
  });
});

const { sendPushBroadcast, pushBroadcastSchema } = await import("../pushBroadcast");

describe("push broadcast links", () => {
  it("'update' sends the store smart link as the push url", async () => {
    const r = await sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "New", body: "Update", link: "update" }));
    expect(r.push_accepted).toBe(1);
    expect(sent[0].url).toBe("https://pocketjobs.co/download");
    expect(sent[0].data).toEqual({ entity: "update" });
  });

  it("other links stay in the app (no url)", async () => {
    await sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "Hi", body: "Post", link: "post" }));
    expect(sent[0].url).toBeUndefined();
  });

  it("rejects links the app doesn't know", () => {
    expect(() => pushBroadcastSchema.parse({ audience: "all", title: "a", body: "b", link: "https://evil.example" })).toThrow();
  });
});

describe("push broadcast reach count", () => {
  const ID = "11111111-1111-1111-1111-111111111111";

  it("doesn't count people OneSignal skipped (no subscribed phone)", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ id: "x", errors: { invalid_aliases: { external_id: [ID] } } }), { status: 200 })
    );
    const r = await sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "a", body: "b" }));
    expect(r.push_requested).toBe(1);
    expect(r.push_accepted).toBe(0);
  });

  it("counts nobody when OneSignal returns no id (none subscribed)", async () => {
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ id: "", errors: ["All included players are not subscribed"] }), { status: 200 })
    );
    const r = await sendPushBroadcast(pushBroadcastSchema.parse({ audience: "all", title: "a", body: "b" }));
    expect(r.push_accepted).toBe(0);
  });

  it("skippedExternalIds ignores ids outside the batch and duplicates", async () => {
    const { skippedExternalIds } = await import("../pushBroadcast");
    expect(skippedExternalIds({ invalid_aliases: { external_id: ["a", "a", "z"] } }, ["a", "b"])).toBe(1);
    expect(skippedExternalIds(["All included players are not subscribed"], ["a"])).toBe(0);
    expect(skippedExternalIds(undefined, ["a"])).toBe(0);
  });
});
