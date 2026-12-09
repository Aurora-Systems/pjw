/**
 * Single choke-point for reporting unexpected errors and security events. Everything is logged as
 * one line of JSON (Netlify function logs), with secrets and personal details scrubbed first.
 * Wiring Sentry is then a one-line change in captureError (after adding a DSN):
 *   import * as Sentry from "@sentry/nextjs"; ... Sentry.captureException(err, { extra: context });
 */

const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const JWT = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g;
const BEARER = /(bearer\s+)[A-Za-z0-9._~+/-]{12,}=*/gi;
const PHONE = /(\+?\d[\d\s-]{7,}\d)/g;
const KEYVAL = /\b(password|secret|token|api[_-]?key|authorization|otp|code)(["']?\s*[:=]\s*["']?)[^\s"',}]{3,}/gi;

/** Remove tokens, keys, codes, emails and phone numbers from text before it is logged. */
export function scrub(text: string): string {
  return text
    .replace(JWT, "[jwt]")
    .replace(BEARER, "$1[token]")
    .replace(KEYVAL, "$1$2[redacted]")
    .replace(EMAIL, "***@$1")
    .replace(PHONE, "[phone]");
}

function scrubValue(v: unknown): unknown {
  if (typeof v === "string") return scrub(v);
  if (Array.isArray(v)) return v.map(scrubValue);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrubValue(x)]));
  return v;
}

export function captureError(err: unknown, context?: Record<string, unknown>): void {
  const payload = {
    level: "error",
    ts: new Date().toISOString(),
    message: scrub(err instanceof Error ? err.message : String(err)),
    stack: err instanceof Error && err.stack ? scrub(err.stack) : undefined,
    ...(scrubValue(context ?? {}) as Record<string, unknown>),
  };
  console.error(JSON.stringify(payload));
}

/** Events worth a human's attention straight away (sent to SECURITY_ALERT_WEBHOOK if set). */
const CRITICAL = new Set([
  "admin.role_change",
  "admin.wallet_adjust",
  "rate_limit.store_unavailable",
  "auth.admin_denied",
  "wallet.integrity",
  "payment.amount_mismatch",
  "auth.mfa_failed",
  "auth.refresh_reuse",
  "admin.mfa_reset",
]);
const lastAlert = new Map<string, number>();

/**
 * A security-relevant event: failed or refused access, rate limits, admin power used, money
 * anomalies. Logged as `{"level":"security","event":...}` so log search and alerts can key on it.
 */
export function securityEvent(event: string, detail: Record<string, unknown> = {}): void {
  const payload = { level: "security", ts: new Date().toISOString(), event, ...(scrubValue(detail) as Record<string, unknown>) };
  console.warn(JSON.stringify(payload));
  const hook = process.env.SECURITY_ALERT_WEBHOOK;
  if (hook && CRITICAL.has(event)) {
    // At most one alert per event type every 10 minutes, so an attack can't flood the channel.
    const now = Date.now();
    if (now - (lastAlert.get(event) ?? 0) > 600_000) {
      lastAlert.set(event, now);
      void fetch(hook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: `PocketJobs security: ${event}`, ...payload }),
      }).catch(() => {});
    }
  }
}
