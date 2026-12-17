import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/db", () => ({ sql: async () => [] }));
const { fcmCredentials, toFcmData, buildMessage, ANDROID_CHANNEL } = await import("../fcm");

const SA = { project_id: "p1", client_email: "a@p1.iam.gserviceaccount.com", private_key: "-----BEGIN PRIVATE KEY-----\nX\n-----END PRIVATE KEY-----\n" };

describe("fcm credentials", () => {
  it("reads the service account as raw JSON", () => {
    expect(fcmCredentials({ FIREBASE_SERVICE_ACCOUNT: JSON.stringify(SA) })).toEqual({
      projectId: "p1", clientEmail: SA.client_email, privateKey: SA.private_key,
    });
  });
  it("reads the service account as base64", () => {
    const b64 = Buffer.from(JSON.stringify(SA)).toString("base64");
    expect(fcmCredentials({ FIREBASE_SERVICE_ACCOUNT: b64 })?.clientEmail).toBe(SA.client_email);
  });
  it("reads the split form and unescapes \\n in the key", () => {
    const c = fcmCredentials({ FIREBASE_CLIENT_EMAIL: "x@y", FIREBASE_PRIVATE_KEY: "a\\nb" });
    expect(c).toEqual({ projectId: "pocket-jobs-z-w-rpdpix", clientEmail: "x@y", privateKey: "a\nb" });
  });
  it("is null when nothing is set or the JSON is broken", () => {
    expect(fcmCredentials({})).toBeNull();
    expect(fcmCredentials({ FIREBASE_SERVICE_ACCOUNT: "{nope" })).toBeNull();
  });
});

describe("fcm message", () => {
  it("turns data values into strings and drops empty ones", () => {
    expect(toFcmData({ entity: "booking", id: 5, extra: { a: 1 }, gone: undefined, nil: null })).toEqual({
      entity: "booking", id: "5", extra: '{"a":1}',
    });
  });
  it("shows a sounding notification on Android and iPhone", () => {
    const m = buildMessage(["t1"], "Hi", "Body", { entity: "jobs-feed" });
    expect(m.notification).toEqual({ title: "Hi", body: "Body" });
    expect(m.android?.notification?.channelId).toBe(ANDROID_CHANNEL);
    expect(m.android?.priority).toBe("high");
    expect(m.apns?.payload?.aps?.sound).toBe("default");
    expect(m.data).toEqual({ entity: "jobs-feed" });
  });
});
