import { sql } from "@/lib/db";
import { json, preflight, safe } from "@/lib/http";
import { maskContactInfo } from "@/lib/moderation";
import { publicArea } from "@/lib/publicJob";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/activity — public marketplace activity for the client home screen, so the app never
 * looks empty: jobs posted today, the latest open jobs, and recently completed jobs.
 *
 * Same privacy rules as the public /j/ page: titles have contact details masked, the area is the
 * town/suburb only, and no names or photos of the people involved are returned.
 */
export const GET = safe(async () => {
  const [today, recent, done] = await Promise.all([
    sql`
      SELECT COUNT(*)::int AS n FROM jobs j JOIN users u ON u.id = j.customer_id
      WHERE j.created_at > now() - interval '24 hours' AND u.deleted_at IS NULL
    `,
    sql`
      SELECT j.id, j.title, j.location, j.created_at, j.budget_min, j.budget_max,
             COALESCE(c.name, j.category) AS category, c.icon
      FROM jobs j JOIN users u ON u.id = j.customer_id
      LEFT JOIN categories c ON c.slug = j.category
      WHERE j.status = 'open' AND u.deleted_at IS NULL
      ORDER BY j.created_at DESC
      LIMIT 6
    `,
    sql`
      SELECT b.id, b.completed_at, COALESCE(c.name, j.category, b.service) AS category, c.icon,
             COALESCE(j.location, b.address) AS location,
             (SELECT r.rating FROM reviews r WHERE r.booking_id = b.id AND r.kind = 'provider' ORDER BY r.created_at DESC LIMIT 1) AS rating
      FROM bookings b
      LEFT JOIN jobs j ON j.id = b.job_id
      LEFT JOIN categories c ON c.slug = j.category
      WHERE b.status = 'completed' AND b.completed_at IS NOT NULL
      ORDER BY b.completed_at DESC
      LIMIT 6
    `,
  ]);

  return json({
    jobs_today: Number(today[0]?.n ?? 0),
    recent_jobs: recent.map((j) => ({
      id: j.id,
      title: maskContactInfo(String(j.title)),
      category: j.category ?? null,
      icon: j.icon ?? null,
      area: publicArea(j.location),
      budget_min: j.budget_min,
      budget_max: j.budget_max,
      created_at: j.created_at,
    })),
    recent_completed: done.map((b) => ({
      id: b.id,
      category: b.category ?? null,
      icon: b.icon ?? null,
      area: publicArea(b.location),
      rating: b.rating == null ? null : Number(b.rating),
      completed_at: b.completed_at,
    })),
  });
});
