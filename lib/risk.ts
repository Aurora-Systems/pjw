import { sql } from "@/lib/db";

/**
 * Sign-up risk check used by automatic worker approval (lib/autoApprove.ts) and shown to admins
 * in the verification queue. It never blocks or bans anyone: a non-empty `reasons` list only
 * means "a person should look at this one before it can take work".
 *
 * Signals are deliberately simple and explainable, so an admin can see exactly why someone was held.
 */

/** Throwaway inbox services used for fake or bulk accounts. */
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "grr.la", "10minutemail.com",
  "10minutemail.net", "temp-mail.org", "tempmail.com", "tempmail.net", "tempmailo.com", "tempail.com", "yopmail.com",
  "yopmail.net", "trashmail.com", "trashmail.de", "getnada.com", "nada.email", "dispostable.com", "maildrop.cc",
  "throwawaymail.com", "fakeinbox.com", "mohmal.com", "emailondeck.com", "mintemail.com", "mytemp.email",
  "burnermail.io", "spamgourmet.com", "mailnesia.com", "moakt.com", "1secmail.com", "1secmail.org", "1secmail.net",
  "mailcatch.com", "inboxkitten.com", "tmpmail.org", "tmpmail.net", "emailfake.com", "fakemail.net", "mailpoof.com",
  "33mail.com", "spambox.us", "trbvm.com", "dropmail.me", "linshiyouxiang.net", "mail.tm", "tmail.ws", "minuteinbox.com",
]);

export type RiskResult = { ok: boolean; reasons: string[] };

const VOWELS = /[aeiouy]/i;

/** Looks like a real person's name: letters (any alphabet), a space or two, no digits, links or mash. */
function nameReasons(name: string | null | undefined): string[] {
  const n = (name ?? "").trim();
  const out: string[] = [];
  if (n.replace(/[^\p{L}]/gu, "").length < 3) out.push("Name is missing or too short");
  if (/\d/.test(n)) out.push("Name contains numbers");
  if (/https?:|www\.|\.com|@/i.test(n)) out.push("Name contains a link or email address");
  if (/(.)\1{3,}/i.test(n)) out.push("Name repeats the same letter 4+ times");
  if (/\b(test|testing|admin|asdf|qwerty|fake|bot|user\d*)\b/i.test(n)) out.push("Name looks like a test or placeholder");
  // a long Latin word with no vowels at all is keyboard mash ("xkcdqwrt")
  if (n.split(/\s+/).some((w) => /^[a-z]{6,}$/i.test(w) && !VOWELS.test(w))) out.push("Name looks like random letters");
  return out;
}

function emailReasons(email: string | null | undefined): string[] {
  const e = (email ?? "").trim().toLowerCase();
  const out: string[] = [];
  const [local = "", domain = ""] = e.split("@");
  if (!domain) return ["No email address"];
  if (DISPOSABLE.has(domain)) out.push(`Throwaway email service (${domain})`);
  const digits = (local.match(/\d/g) ?? []).length;
  if (local.length >= 12 && digits / local.length > 0.5) out.push("Email address is mostly random numbers");
  if (/^[a-z0-9]{14,}$/.test(local) && !VOWELS.test(local.replace(/\d/g, ""))) out.push("Email address looks randomly generated");
  return out;
}

/**
 * Assess one user. `recentFromSameNetwork` is how many worker sign-ups finished from the same
 * internet connection in the last 24 hours (counted at onboarding; pass null when unknown).
 */
export async function assessSignup(userId: string, recentFromSameNetwork: number | null = null): Promise<RiskResult> {
  const rows = await sql`
    SELECT u.full_name, u.email, u.phone, u.didit_status, u.deleted_at, u.created_at
    FROM users u WHERE u.id = ${userId}
  `;
  const u = rows[0];
  if (!u) return { ok: false, reasons: ["Account not found"] };
  const reasons = [...nameReasons(u.full_name as string), ...emailReasons(u.email as string)];
  if (u.deleted_at) reasons.push("Account is banned or deleted");
  if (String(u.didit_status ?? "").toLowerCase() === "declined" || String(u.didit_status ?? "").toLowerCase() === "rejected") {
    reasons.push("Failed the ID check");
  }
  if (recentFromSameNetwork != null && recentFromSameNetwork > 3) {
    reasons.push(`${recentFromSameNetwork} worker sign-ups from the same connection in 24 hours`);
  }
  // Same phone number as a banned account.
  if (u.phone) {
    const banned = await sql`SELECT 1 FROM users WHERE phone = ${u.phone} AND id <> ${userId} AND deleted_at IS NOT NULL LIMIT 1`;
    if (banned.length) reasons.push("Phone number matches a banned account");
  }
  // Same email inbox as a banned account (dots and +tags ignored, as Gmail does).
  const norm = (x: string) => {
    const [l = "", d = ""] = x.toLowerCase().split("@");
    return `${l.split("+")[0].replace(/\./g, "")}@${d}`;
  };
  if (u.email) {
    const n = norm(String(u.email));
    const dupes = await sql`
      SELECT email FROM users
      WHERE deleted_at IS NOT NULL AND id <> ${userId} AND split_part(lower(email), '@', 2) = ${n.split("@")[1]}
      LIMIT 200
    `;
    if (dupes.some((d) => norm(String(d.email)) === n)) reasons.push("Email matches a banned account");
  }
  return { ok: reasons.length === 0, reasons };
}
