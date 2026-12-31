import { isFcmConfigured, sendToTokens, tokensFor } from "@/lib/fcm";

/**
 * Push sending (server-side) through Firebase Cloud Messaging (lib/fcm.ts), to every phone the
 * user registered. Failures are LOGGED, never thrown: check the function logs for "[push]" and "[fcm]".
 */
export function isPushConfigured(): boolean {
  return isFcmConfigured();
}

let warnedUnconfigured = false;

/** Returns whether at least one of the user's phones was reached. */
export async function sendPush(
  userId: string,
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<boolean> {
  if (!isFcmConfigured()) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      console.error("[push] the Firebase keys (FIREBASE_SERVICE_ACCOUNT) are not set: no push notifications are being sent");
    }
    return false;
  }
  try {
    const tokens = (await tokensFor([userId])).map((t) => t.token);
    if (!tokens.length) {
      console.warn(`[push] user ${userId} has no registered phone`);
      return false;
    }
    const ok = await sendToTokens(tokens, title, body, data);
    if (!ok.length) console.warn(`[push] delivered to none of ${tokens.length} phone(s) of user ${userId}`);
    return ok.length > 0;
  } catch (e) {
    console.error("[push] failed:", e);
    return false;
  }
}
