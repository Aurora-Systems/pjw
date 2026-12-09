import type { NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { json, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

const sosSchema = z.object({
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  accuracy: z.number().min(0).max(100000).nullish(),
  booking_id: z.string().trim().max(64).nullish(),
  note: z.string().trim().max(1000).nullish(),
  kind: z.enum(["alert", "safe"]).default("alert"),
});

/**
 * POST /api/sos — a signed-in person pressed the panic button (or marked themselves safe).
 * Stored in the enquiries table with an "SOS" subject so it shows at the top of the admin
 * Messages inbox straight away; no new table needed. Calling emergency services and alerting
 * family happen on the phone itself (tel: and share links), because only the person's own
 * phone can do that.
 */
export const POST = safe(async (req: NextRequest) => {
  const auth = await requireAuth(req);
  await rateLimit(`sos:${auth.sub}`, 12, 600);
  const body = await parseBody(req, sosSchema);

  const rows = await sql`SELECT full_name, email, phone FROM users WHERE id = ${auth.sub}`;
  const u = rows[0] ?? {};
  const where =
    body.lat != null && body.lng != null
      ? `https://maps.google.com/?q=${body.lat.toFixed(6)},${body.lng.toFixed(6)}${body.accuracy ? ` (±${Math.round(body.accuracy)} m)` : ""}`
      : "Location not shared";
  const lines = [
    body.kind === "safe" ? "Marked themselves SAFE after an SOS." : "PANIC BUTTON PRESSED. Contact this person now.",
    `Where: ${where}`,
    body.booking_id ? `Booking: ${body.booking_id}` : null,
    body.note ? `Note: ${body.note}` : null,
    `Time: ${new Date().toISOString()}`,
  ].filter(Boolean);

  await sql`
    INSERT INTO enquiries (source, user_id, name, email, phone, subject, message)
    VALUES ('app', ${auth.sub}, ${(u.full_name as string | null) ?? "PocketJobs user"}, ${(u.email as string | null) ?? null},
            ${(u.phone as string | null) ?? null}, ${body.kind === "safe" ? "SOS: now safe" : "SOS: emergency alert"}, ${lines.join("\n")})
  `;
  return json({ ok: true });
});
