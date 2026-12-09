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
vi.mock("@/lib/push", () => ({ isPushConfigured: () => true }));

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
