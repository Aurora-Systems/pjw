import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getMessaging, type MulticastMessage } from "firebase-admin/messaging";
import { sql } from "@/lib/db";

/**
 * Firebase Cloud Messaging (FCM): the same push system as Amey AI. Phones register their FCM token
 * with POST /api/push/devices (table push_devices); we send to every token a user has, on Android
 * directly and on iPhone through Apple (APNs key uploaded in the Firebase console).
 *
 * Credentials (Firebase project "PocketJobs ZW", pocket-jobs-z-w-rpdpix), either:
 *   FIREBASE_SERVICE_ACCOUNT   the service-account JSON (raw or base64), or
 *   FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (+ optional FIREBASE_PROJECT_ID), the smaller
 *   form, for hosts with a tight limit on the total size of environment variables.
 * Without them every send is a logged no-op.
 */
const DEFAULT_PROJECT = "pocket-jobs-z-w-rpdpix";
/** One FCM multicast call takes at most 500 tokens. */
export const FCM_BATCH = 500;
/** Android notification channel; the app creates it on start (src/lib/push.ts). */
export const ANDROID_CHANNEL = "pocketjobs";

type Creds = { projectId: string; clientEmail: string; privateKey: string };

export function fcmCredentials(env: Record<string, string | undefined> = process.env): Creds | null {
  const raw = env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    try {
      const text = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
      const j = JSON.parse(text) as { project_id?: string; client_email?: string; private_key?: string };
      if (j.client_email && j.private_key) {
        return { projectId: j.project_id || DEFAULT_PROJECT, clientEmail: j.client_email, privateKey: j.private_key };
      }
    } catch {
      console.error("[fcm] FIREBASE_SERVICE_ACCOUNT is not valid JSON (raw or base64)");
    }
  }
  if (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    return {
      projectId: env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      // Env UIs often store the PEM with literal "\n".
      privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    };
  }
  return null;
}

export function isFcmConfigured(): boolean {
  return fcmCredentials() !== null;
}

let app: App | null = null;
function firebase(): App | null {
  if (app) return app;
  const c = fcmCredentials();
  if (!c) return null;
  app = getApps().find((a) => a.name === "pocketjobs-fcm") ?? initializeApp({ credential: cert(c), projectId: c.projectId }, "pocketjobs-fcm");
  return app;
}

/** FCM data values must be strings. */
export function toFcmData(data?: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(data ?? {})) {
    if (v === undefined || v === null) continue;
    out[k] = typeof v === "string" ? v : JSON.stringify(v);
  }
  return out;
}

/**
 * Whether an error means this token will never work again (app removed, token rotated or garbage).
 * invalid-argument also covers a message WE built badly, and mismatched-credential means the server
 * holds the wrong Firebase key: deleting on those would wipe every phone after one bad deploy.
 */
export function isDeadToken(code?: string, message?: string): boolean {
  if (code === "messaging/registration-token-not-registered" || code === "messaging/invalid-registration-token") return true;
  return code === "messaging/invalid-argument" && /registration token/i.test(message ?? "");
}

export function buildMessage(tokens: string[], title: string, body: string, data?: Record<string, unknown>): MulticastMessage {
  return {
    tokens,
    notification: { title, body },
    data: toFcmData(data),
    android: { priority: "high", notification: { channelId: ANDROID_CHANNEL, sound: "default" } },
    apns: { payload: { aps: { sound: "default" } } },
  };
}

/**
 * Send one notification to a list of tokens. Removes tokens FCM says are dead.
 * Returns the tokens that were accepted. Never throws.
 */
export async function sendToTokens(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<string[]> {
  const fb = firebase();
  if (!fb || tokens.length === 0) return [];
  const ok: string[] = [];
  const dead: string[] = [];
  for (let i = 0; i < tokens.length; i += FCM_BATCH) {
    const chunk = tokens.slice(i, i + FCM_BATCH);
    try {
      const res = await getMessaging(fb).sendEachForMulticast(buildMessage(chunk, title, body, data));
      res.responses.forEach((r, j) => {
        if (r.success) ok.push(chunk[j]);
        else if (r.error && isDeadToken(r.error.code, r.error.message)) dead.push(chunk[j]);
        else console.error("[fcm] send failed:", r.error?.code, r.error?.message);
      });
    } catch (e) {
      console.error("[fcm] request failed:", e);
    }
  }
  if (dead.length) {
    try {
      await sql`DELETE FROM push_devices WHERE token = ANY(${dead}::text[])`;
    } catch (e) {
      console.error("[fcm] could not remove dead tokens:", e);
    }
  }
  return ok;
}

/** Every registered phone of these users. */
export async function tokensFor(userIds: string[]): Promise<{ token: string; user_id: string }[]> {
  if (userIds.length === 0) return [];
  const rows = await sql`SELECT token, user_id FROM push_devices WHERE user_id = ANY(${userIds}::uuid[])`;
  return rows.map((r) => ({ token: String(r.token), user_id: String(r.user_id) }));
}
