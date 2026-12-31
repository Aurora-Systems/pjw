import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/ratelimit";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import { notify } from "@/lib/notify";
import { canTakeWork, chargeCommissionOrFree } from "@/lib/wallet";
import { sameWorld } from "@/lib/testAccounts";
import { z } from "zod";
import { parseBody, zDateText, zLat, zLng, zNumeric } from "@/lib/validate";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/bookings — bookings for the signed-in user.
 * Customers see bookings they made; providers see bookings assigned to them.
 */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);

  const column = auth.role === "provider" ? "provider_id" : "customer_id";
  const otherName = auth.role === "provider" ? "cu.full_name" : "pr.full_name";
  const otherAvatar = auth.role === "provider" ? "cu.avatar_url" : "pr.avatar_url";
  // The counterparty's reputation: a provider sees the client's rating; a customer sees the provider's.
  const otherRating = auth.role === "provider" ? "cu.client_rating" : "pp.rating";
  const otherRatingCount =
    auth.role === "provider" ? "cu.client_reviews_count" : "pp.reviews_count";

  const p = req.nextUrl.searchParams;
  const limit = Math.min(Math.max(Number(p.get("limit")) || 100, 1), 200);
  const offset = Math.max(Number(p.get("offset")) || 0, 0);

  const text = `
    SELECT b.*, ${otherName} AS counterparty_name,
           ${otherAvatar} AS counterparty_avatar_url,
           ${otherRating} AS counterparty_rating,
           ${otherRatingCount} AS counterparty_reviews_count
    FROM bookings b
    JOIN users cu ON cu.id = b.customer_id
    JOIN users pr ON pr.id = b.provider_id
    LEFT JOIN provider_profiles pp ON pp.user_id = b.provider_id
    WHERE b.${column} = $1
    ORDER BY b.created_at DESC
    LIMIT $2 OFFSET $3
  `;
  const bookings = await sql.query(text, [auth.sub, limit, offset]);
  return json({ bookings });
});

const bookingSchema = z.object({
  provider_id: z.string().uuid(),
  service: z.string().trim().min(1).max(300),
  scheduled_at: zDateText.nullish(),
  address: z.string().trim().max(500).nullish(),
  notes: z.string().trim().max(5000).nullish(),
  total: zNumeric(0, 1_000_000).nullish(),
  payment_method: z.string().trim().max(40).nullish(),
  lat: zLat.nullish(),
  lng: zLng.nullish(),
  idempotency_key: z.string().max(200).nullish(),
});

/** POST /api/bookings — direct booking of a provider (no open-bid flow). */
export const POST = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`booking:${auth.sub}`, 20, 3600);

  const body = await parseBody(req, bookingSchema);
  // Booking yourself would let a worker complete it and write their own reviews.
  if (body.provider_id === auth.sub) return error("You can't book yourself.", 403);
  // Admin test accounts and real accounts never trade with each other (lib/testAccounts.ts).
  if (!(await sameWorld(auth.sub, body.provider_id))) return error("Provider not found", 404);

  // Retry safety: if the client resends the same idempotency_key, return the existing booking
  // instead of creating a second one (and double-charging commission).
  const idemKey = body.idempotency_key || req.headers.get("idempotency-key")?.slice(0, 200) || null;
  if (idemKey) {
    const existing = await sql`SELECT * FROM bookings WHERE idempotency_key = ${idemKey} AND customer_id = ${auth.sub}`;
    if (existing.length > 0) return json({ booking: existing[0] }, { status: 200 });
  }

  // Respect blocks in either direction, as in chat.
  const blocked = await sql`
    SELECT 1 FROM user_blocks
    WHERE (blocker_id = ${auth.sub} AND blocked_id = ${body.provider_id})
       OR (blocker_id = ${body.provider_id} AND blocked_id = ${auth.sub})
    LIMIT 1
  `;
  if (blocked.length > 0) return error("You can't book this provider.", 403);

  // The provider must be a real provider (not banned or deleted) with a positive balance to take
  // this booking.
  const prov = await sql`
    SELECT pp.hourly_rate FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
    WHERE pp.user_id = ${body.provider_id} AND u.deleted_at IS NULL
  `;
  if (prov.length === 0) return error("Provider not found", 404);
  if (!(await canTakeWork(body.provider_id))) {
    return error("This provider isn't accepting bookings right now. Please try another provider.", 409);
  }

  const rows = await sql`
    INSERT INTO bookings (customer_id, provider_id, service, scheduled_at, address, notes, total, payment_method, lat, lng, idempotency_key)
    VALUES (${auth.sub}, ${body.provider_id}, ${body.service}, ${body.scheduled_at ?? null},
            ${body.address ?? null}, ${body.notes ?? null}, ${body.total ?? null}, ${body.payment_method ?? null},
            ${body.lat ?? null}, ${body.lng ?? null}, ${idemKey})
    ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
    RETURNING *
  `;
  // If the insert hit the idempotency conflict, fetch and return the winning row (no re-charge).
  if (rows.length === 0) {
    // Only ever the caller's own booking: someone else's key must not hand over their address.
    const winner = await sql`SELECT * FROM bookings WHERE idempotency_key = ${idemKey} AND customer_id = ${auth.sub}`;
    if (winner.length > 0) return json({ booking: winner[0] }, { status: 200 });
    return error("Could not create the booking. Please try again.", 409);
  }

  // Commission basis is derived server-side: the larger of the client's stated total and
  // the provider's hourly rate, so a client can't zero out platform revenue by sending total=0.
  const rate = Number(prov[0].hourly_rate ?? 0);
  const commissionBasis = Math.max(body.total ?? 0, Number.isFinite(rate) ? rate : 0);
  await chargeCommissionOrFree(body.provider_id, rows[0].id, commissionBasis, String(body.service));

  await notify(body.provider_id, "jobs", "New booking", `You have a new booking: ${body.service}`, {
    entity: "booking",
    id: rows[0].id,
  });

  return json({ booking: rows[0] }, { status: 201 });
});
