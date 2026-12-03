import { sql } from "@/lib/db";
import { notify } from "@/lib/notify";
import { assessSignup, type RiskResult } from "@/lib/risk";
import { track } from "@/lib/analytics";

/**
 * Automatic approval of new workers ("cleared to work" = users.id_verified, which lets them send
 * offers and be hired). Clean sign-ups are approved the moment they finish their profile; anything
 * the risk check flags stays in the admin verification queue with the reasons shown.
 *
 * This is NOT the public "Verified" badge: that still comes only from passing the Didit ID check
 * (lib/didit.ts), so clients can always tell an approved worker from an ID-verified one.
 *
 * Switch off with AUTO_APPROVE_PROVIDERS=false (everyone then waits for manual approval, as before).
 */
export function autoApproveEnabled(): boolean {
  return (process.env.AUTO_APPROVE_PROVIDERS ?? "true").toLowerCase() !== "false";
}

/** Count (and record) a worker sign-up from this connection in the current 24-hour window. */
export async function countSignupFromNetwork(ip: string): Promise<number | null> {
  if (!ip || ip === "unknown") return null;
  const bucket = `onboard:ip:${ip}:${Math.floor(Date.now() / 86_400_000)}`;
  try {
    const rows = await sql`
      INSERT INTO rate_limits (bucket, count, expires_at) VALUES (${bucket}, 1, now() + interval '1 day')
      ON CONFLICT (bucket) DO UPDATE SET count = rate_limits.count + 1
      RETURNING count
    `;
    return Number(rows[0]?.count ?? 0);
  } catch {
    return null;
  }
}

export async function autoApproveProvider(userId: string, ip: string): Promise<{ approved: boolean } & RiskResult> {
  const recent = await countSignupFromNetwork(ip);
  const risk = await assessSignup(userId, recent);
  if (!autoApproveEnabled()) return { approved: false, ...risk };
  if (!risk.ok) {
    track(userId, "provider_held_for_review", { reasons: risk.reasons });
    return { approved: false, ...risk };
  }
  const rows = await sql`
    UPDATE users SET id_verified = true, verification_status = 'verified'
    WHERE id = ${userId} AND id_verified = false AND deleted_at IS NULL
    RETURNING id
  `;
  if (rows.length) {
    track(userId, "provider_auto_approved", {});
    await notify(
      userId,
      "system",
      "You're approved to work on PocketJobs",
      "You can now send offers on jobs near you. Verify your ID in your profile to get the Verified badge clients look for.",
      { entity: "jobs-feed" }
    );
  }
  return { approved: rows.length > 0, ...risk };
}
