import type { NextRequest } from "next/server";
import { captureError } from "@/lib/observability";
import crypto from "crypto";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { json, error, preflight, publicBaseUrl, safe } from "@/lib/http";
import { initiateTransaction, isPesepayConfigured } from "@/lib/pesepay";
import { TOPUP_PACKAGES } from "@/lib/wallet";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/provider/topup — start a Pesepay payment to top up the provider's wallet.
 * Body: { amount } (must be one of TOPUP_PACKAGES). Returns { redirectUrl, referenceNumber }.
 * The wallet is credited once the payment is confirmed paid (webhook / status poll).
 */
export const POST = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`topup:${auth.sub}`, 10, 3600);
  // Gated on owning a provider profile, not the current role — a user in client mode still
  // needs to be able to top up the balance they will spend when they switch back.
  const profile = await sql`SELECT 1 FROM provider_profiles WHERE user_id = ${auth.sub}`;
  if (profile.length === 0) return error("No wallet on this account", 403);
  if (!isPesepayConfigured()) {
    return error("Payments are not configured yet (missing Pesepay keys).", 503);
  }
  // We only ever credit USD top-ups (confirmedUsdAmount enforces this). A non-USD config
  // would take real money and silently never credit the wallet, so fail loudly instead.
  if ((process.env.PESEPAY_CURRENCY || "USD") !== "USD") {
    return error("Wallet top-ups are only supported in USD right now.", 503);
  }

  let body: { amount?: number };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  const amount = Number(body.amount);
  if (!TOPUP_PACKAGES.includes(amount)) {
    return error(`amount must be one of: ${TOPUP_PACKAGES.join(", ")}`);
  }

  const base = publicBaseUrl(req);
  const currency = process.env.PESEPAY_CURRENCY || "USD";

  let tx;
  try {
    tx = await initiateTransaction({
      amount,
      currencyCode: currency,
      reasonForPayment: "PocketJobs wallet top-up",
      returnUrl: `${base}/payment/return`,
      resultUrl: `${base}/api/payments/webhook`,
      // Must be unique per attempt — Pesepay rejects a reused merchant reference.
      merchantReference: `topup-${crypto.randomUUID()}`,
    });
  } catch (e) {
    captureError(e, { scope: "provider/topup" });
    return error("Could not start payment right now. Please try again in a minute.", 502);
  }

  await sql`
    INSERT INTO payments (user_id, kind, reference_number, poll_url, redirect_url, amount, currency, status)
    VALUES (${auth.sub}, 'topup', ${tx.referenceNumber}, ${tx.pollUrl ?? null}, ${tx.redirectUrl ?? null},
            ${amount}, ${currency}, 'pending')
    ON CONFLICT (reference_number) DO NOTHING
  `;

  return json({ redirectUrl: tx.redirectUrl, referenceNumber: tx.referenceNumber });
});
