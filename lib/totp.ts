import crypto from "crypto";

/**
 * Authenticator-app codes (TOTP, RFC 6238: 6 digits, 30-second steps, HMAC-SHA1), the kind
 * Google Authenticator, Microsoft Authenticator, 1Password and Authy all read.
 *
 * The shared secret is stored ENCRYPTED (AES-256-GCM) so a database leak alone doesn't hand
 * over every admin's second factor. The key comes from TOTP_ENC_KEY, or failing that is derived
 * from JWT_SECRET (which never lives in the database).
 */

const STEP = 30;
const DIGITS = 6;
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/[\s=-]/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("bad base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new random secret, base32 (what authenticator apps expect). */
export function newSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function codeAt(secretB32: string, step: number): string {
  const key = base32Decode(secretB32);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", key).update(msg).digest();
  const off = h[h.length - 1] & 15;
  const n = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(n % 10 ** DIGITS).padStart(DIGITS, "0");
}

export function currentStep(now = Date.now()): number {
  return Math.floor(now / 1000 / STEP);
}

/**
 * Check a code, allowing one step of clock drift either way. Returns the step it matched (so
 * the caller can refuse that step again: a code works once), or null.
 */
export function verifyCode(secretB32: string, code: string, lastUsedStep: number | null, now = Date.now()): number | null {
  const c = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const s = currentStep(now);
  for (const step of [s, s - 1, s + 1]) {
    if (lastUsedStep != null && step <= lastUsedStep) continue;
    const expected = codeAt(secretB32, step);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(c))) return step;
  }
  return null;
}

/** otpauth:// link that authenticator apps import (as a QR code or a tap on a phone). */
export function otpauthUrl(secretB32: string, account: string): string {
  const issuer = "PocketJobs";
  return `otpauth://totp/${encodeURIComponent(`${issuer}:${account}`)}?secret=${secretB32}&issuer=${issuer}&algorithm=SHA1&digits=${DIGITS}&period=${STEP}`;
}

/* ---------------- secret encryption at rest ---------------- */

function encKey(): Buffer {
  const base = process.env.TOTP_ENC_KEY || process.env.JWT_SECRET;
  if (!base) throw new Error("No key for authenticator secrets (TOTP_ENC_KEY / JWT_SECRET)");
  return crypto.createHash("sha256").update(`pj-totp:${base}`).digest();
}

export function sealSecret(secretB32: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const body = Buffer.concat([c.update(secretB32, "utf8"), c.final()]);
  return `v1.${iv.toString("base64url")}.${body.toString("base64url")}.${c.getAuthTag().toString("base64url")}`;
}

export function openSecret(sealed: string): string {
  const [v, iv, body, tag] = sealed.split(".");
  if (v !== "v1" || !iv || !body || !tag) throw new Error("bad sealed secret");
  const d = crypto.createDecipheriv("aes-256-gcm", encKey(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(body, "base64url")), d.final()]).toString("utf8");
}

/* ---------------- one-time recovery codes ---------------- */

/** Ten single-use recovery codes like "k7qd-9xmp", for when the phone is lost. */
export function newRecoveryCodes(n = 10): string[] {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length: n }, () => {
    const b = crypto.randomBytes(8);
    const s = Array.from(b, (x) => alphabet[x % alphabet.length]).join("");
    return `${s.slice(0, 4)}-${s.slice(4, 8)}`;
  });
}

export function hashRecovery(code: string): string {
  return crypto.createHash("sha256").update(`pj-recovery:${code.trim().toLowerCase()}`).digest("hex");
}
