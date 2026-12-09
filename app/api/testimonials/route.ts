import { sql } from "@/lib/db";
import { json, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/testimonials — public. Recent real 4 and 5-star reviews for the marketing site.
 * Returns reviewer first name + provider name; empty array if there are none yet
 * (the landing then shows an honest non-testimonial fallback).
 */
export const GET = safe(async () => {
  // Real reviews only: 4 or 5 stars, at least three words, one per reviewer and provider pair.
  const testimonials = await sql`
    SELECT DISTINCT ON (r.reviewer_id, r.provider_id)
           r.comment, r.rating, r.created_at,
           split_part(cu.full_name, ' ', 1) AS reviewer_first_name,
           pr.full_name AS provider_name,
           COALESCE(c.name, pp.primary_category) AS primary_category
    FROM reviews r
    JOIN users cu ON cu.id = r.reviewer_id
    JOIN users pr ON pr.id = r.provider_id
    LEFT JOIN provider_profiles pp ON pp.user_id = r.provider_id
    LEFT JOIN categories c ON c.slug = pp.primary_category
    WHERE r.rating >= 4 AND r.comment IS NOT NULL
      AND array_length(regexp_split_to_array(trim(r.comment), '\\s+'), 1) >= 3
      AND cu.deleted_at IS NULL AND pr.deleted_at IS NULL
    ORDER BY r.reviewer_id, r.provider_id, r.created_at DESC
  `;
  testimonials.sort((a, b) => +new Date(b.created_at as string) - +new Date(a.created_at as string));
  testimonials.splice(9);
  return json({ testimonials }, { edgeCacheSeconds: 600 });
});
