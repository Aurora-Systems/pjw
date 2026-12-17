import { z } from "zod";
import { sql } from "@/lib/db";
import { isOneSignalConfigured, isPushConfigured } from "@/lib/push";
import { isFcmConfigured, sendToTokens, tokensFor } from "@/lib/fcm";

/**
 * Admin mass notification: one in-app notification for everyone in an audience, plus a push to
 * every device of theirs that allows notifications.
 *
 * Unlike mass email this fits in one request: the in-app rows are a single INSERT ... SELECT, and
 * OneSignal takes up to 2,000 people per call, so even 10,000 users is five calls.
 * Uses the existing notifications table, so no schema change.
 */
const PER_CALL = 2000;

export const PUSH_AUDIENCES = ["all", "customers", "providers", "corporate"] as const;
export type PushAudience = (typeof PUSH_AUDIENCES)[number];

/** Where tapping it takes people. Must be an entity the app's notifyRoute knows. */
export const PUSH_LINKS = ["none", "post", "jobs-feed", "verify", "wallet", "update"] as const;

/**
 * "update" opens the store: OneSignal opens `url` itself when the push is tapped, so this works in
 * every app build already on people's phones (none of them know an "update" screen). The link
 * redirects each phone to its own store (app/download/route.ts).
 */
const UPDATE_URL = `${(process.env.APP_PUBLIC_URL || "https://pocketjobs.co").replace(/\/$/, "")}/download`;

export const pushBroadcastSchema = z.object({
  audience: z.enum(PUSH_AUDIENCES),
  title: z.string().trim().min(1, "Add a title").max(65, "Keep the title under 65 characters"),
  body: z.string().trim().min(1, "Write the message").max(240, "Keep the message under 240 characters"),
  link: z.enum(PUSH_LINKS).default("none"),
  dry_run: z.boolean().default(false),
});
export type PushBroadcastInput = z.infer<typeof pushBroadcastSchema>;

/** Same people as mass email (not deleted, never admins), minus anyone who muted "system" notices. */
async function audienceIds(audience: PushAudience) {
  const rows = await sql`
    SELECT u.id, COALESCE(np.push_enabled, true) AS push_ok
    FROM users u
    LEFT JOIN notification_prefs np ON np.user_id = u.id
    WHERE u.deleted_at IS NULL
      AND u.role <> 'admin'
      AND NOT ('system' = ANY(COALESCE(np.muted_types, ARRAY[]::text[])))
      AND CASE ${audience}::text
            WHEN 'all'       THEN true
            WHEN 'customers' THEN u.role = 'customer'
            WHEN 'providers' THEN EXISTS (SELECT 1 FROM provider_profiles p WHERE p.user_id = u.id)
            WHEN 'corporate' THEN u.role = 'corporate'
            ELSE false
          END
  `;
  return rows.map((r) => ({ id: String(r.id), pushOk: r.push_ok !== false }));
}

export async function pushAudienceCounts() {
  const out: Record<PushAudience, { people: number; push: number }> = {
    all: { people: 0, push: 0 },
    customers: { people: 0, push: 0 },
    providers: { people: 0, push: 0 },
    corporate: { people: 0, push: 0 },
  };
  for (const a of PUSH_AUDIENCES) {
    const ids = await audienceIds(a);
    out[a] = { people: ids.length, push: ids.filter((x) => x.pushOk).length };
  }
  return out;
}

/** How many of `chunk` OneSignal reported as not reachable (no subscribed device for that external id). */
export function skippedExternalIds(errors: unknown, chunk: string[]): number {
  if (!errors || typeof errors !== "object" || Array.isArray(errors)) return 0;
  const e = errors as { invalid_aliases?: { external_id?: unknown }; invalid_external_user_ids?: unknown };
  const list = e.invalid_aliases?.external_id ?? e.invalid_external_user_ids;
  if (!Array.isArray(list)) return 0;
  const inChunk = new Set(chunk);
  return new Set(list.map(String).filter((x) => inChunk.has(x))).size;
}

export async function sendPushBroadcast(input: PushBroadcastInput) {
  const people = await audienceIds(input.audience);
  const data = input.link === "none" ? { entity: "broadcast" } : { entity: input.link };
  if (input.dry_run || people.length === 0) {
    return { people: people.length, in_app: 0, push_requested: 0, push_accepted: 0, push_configured: isPushConfigured() };
  }

  const ids = people.map((p) => p.id);
  const inserted = await sql`
    INSERT INTO notifications (user_id, type, title, body, data)
    SELECT x, 'system', ${input.title}::text, ${input.body}::text, ${JSON.stringify(data)}::jsonb
    FROM unnest(${ids}::uuid[]) AS x
    RETURNING id
  `;

  const pushIds = people.filter((p) => p.pushOk).map((p) => p.id);
  let accepted = 0;

  // 1) Firebase (FCM): every registered phone of these people. Count people, not phones.
  const reachedByFcm = new Set<string>();
  if (isFcmConfigured()) {
    try {
      const devices = await tokensFor(pushIds);
      const owner = new Map(devices.map((d) => [d.token, d.user_id]));
      const fcmData = input.link === "update" ? { ...data, url: UPDATE_URL } : data;
      const ok = await sendToTokens(devices.map((d) => d.token), input.title, input.body, fcmData);
      for (const t of ok) reachedByFcm.add(owner.get(t)!);
      accepted += reachedByFcm.size;
    } catch (e) {
      console.error("[push-broadcast] FCM failed:", e);
    }
  }

  // 2) OneSignal, only for people Firebase didn't reach (older app versions).
  const legacyIds = pushIds.filter((id) => !reachedByFcm.has(id));
  if (isOneSignalConfigured()) {
    for (let i = 0; i < legacyIds.length; i += PER_CALL) {
      const chunk = legacyIds.slice(i, i + PER_CALL);
      try {
        const res = await fetch("https://api.onesignal.com/notifications", {
          method: "POST",
          headers: { "content-type": "application/json", Authorization: `Key ${process.env.ONESIGNAL_REST_API_KEY}` },
          body: JSON.stringify({
            app_id: process.env.ONESIGNAL_APP_ID,
            target_channel: "push",
            include_aliases: { external_id: chunk },
            headings: { en: input.title },
            contents: { en: input.body },
            data,
            ...(input.link === "update" ? { url: UPDATE_URL } : {}),
          }),
        });
        const out = (await res.json().catch(() => null)) as { id?: string; errors?: unknown } | null;
        if (res.ok && out?.id) {
          // OneSignal answers 200 for the whole batch but quietly skips people with no subscribed
          // phone, listing them in errors.invalid_aliases. Only count the ones it kept.
          const skipped = skippedExternalIds(out.errors, chunk);
          accepted += chunk.length - skipped;
          if (skipped) console.warn(`[push-broadcast] ${skipped} of ${chunk.length} have no subscribed phone`);
        } else if (res.ok) {
          // No id: nobody in this batch had a subscribed phone ("All included players are not subscribed").
          console.warn(`[push-broadcast] none of ${chunk.length} have a subscribed phone:`, JSON.stringify(out?.errors ?? out));
        } else console.error(`[push-broadcast] OneSignal (${res.status}):`, JSON.stringify(out?.errors ?? out));
      } catch (e) {
        console.error("[push-broadcast] request failed:", e);
      }
    }
  }
  return {
    people: people.length,
    in_app: inserted.length,
    push_requested: pushIds.length,
    push_accepted: accepted,
    push_configured: isPushConfigured(),
  };
}
