/**
 * OneSignal push sending (server-side). Targets a user by their external id
 * (their PocketJobs user id, set via OneSignal.login on the device).
 * No-ops if OneSignal isn't configured, so callers never need to guard.
 *
 * Failures are LOGGED, never thrown. Before, the response was ignored entirely, so a wrong REST
 * key, a missing app id or "this user has no subscribed device" all failed in silence and nobody
 * could tell why people weren't getting notifications. Check the function logs for "[push]".
 */
const API = "https://api.onesignal.com/notifications";

export function isPushConfigured(): boolean {
  return Boolean(process.env.ONESIGNAL_APP_ID && process.env.ONESIGNAL_REST_API_KEY);
}

let warnedUnconfigured = false;

export async function sendPush(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<boolean> {
  if (!isPushConfigured()) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      console.error("[push] ONESIGNAL_APP_ID / ONESIGNAL_REST_API_KEY not set — no push notifications are being sent");
    }
    return false;
  }
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Key ${process.env.ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify({
        app_id: process.env.ONESIGNAL_APP_ID,
        target_channel: "push",
        include_aliases: { external_id: [userId] },
        headings: { en: title },
        contents: { en: body },
        data,
      }),
    });
    const out = (await res.json().catch(() => null)) as { id?: string; errors?: unknown } | null;
    if (!res.ok) {
      console.error(`[push] OneSignal rejected the request (${res.status}):`, JSON.stringify(out?.errors ?? out));
      return false;
    }
    // A 200 with no id (or with errors) usually means the user has no subscribed device:
    // they never allowed notifications, or never opened a build that links their account.
    if (!out?.id || out.errors) {
      console.warn(`[push] not delivered to user ${userId}:`, JSON.stringify(out?.errors ?? "no subscribed device"));
      return false;
    }
    return true;
  } catch (e) {
    console.error("[push] request failed:", e);
    return false;
  }
}
