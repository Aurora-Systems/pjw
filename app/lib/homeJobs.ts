import { cache } from "react";
import { sql } from "@/lib/db";
import { maskContactInfo } from "@/lib/moderation";
import { budgetLabel, publicArea } from "@/lib/publicJob";

/** A recent job, reduced to what a share link would show anyone: no names, no street, contacts masked. */
export type HomeJob = {
  title: string;
  category: string | null;
  slug: string | null;
  area: string | null;
  budget: string | null;
  status: string;
  offers: number;
};

/**
 * Real jobs for the home page "See what others are getting done" rows. Recent, not cancelled,
 * poster account still active. Any database error returns [] and the rows fall back to the
 * common job types from lib/places (labelled as examples, never as real posts).
 */
export const homeJobs = cache(async (): Promise<HomeJob[]> => {
  try {
    const rows = await sql`
      SELECT j.title, j.location, j.status, j.budget_min, j.budget_max, j.category AS slug,
             COALESCE(c.name, j.category) AS category,
             (SELECT count(*) FROM bids b WHERE b.job_id = j.id)::int AS offers
      FROM jobs j
      JOIN users u ON u.id = j.customer_id
      LEFT JOIN categories c ON c.slug = j.category
      WHERE u.deleted_at IS NULL AND j.status <> 'cancelled'
        AND COALESCE(u.email, '') NOT LIKE '%@test-accounts.pocketjobs.invalid'
        AND j.created_at > now() - interval '180 days'
        AND length(trim(j.title)) BETWEEN 10 AND 70
      ORDER BY j.created_at DESC
      LIMIT 60
    `;
    return rows.map((j) => ({
      title: maskContactInfo(String(j.title)),
      category: j.category ?? null,
      slug: j.slug ?? null,
      area: publicArea(j.location as string | null),
      budget: budget(num(j.budget_min), num(j.budget_max)),
      status: String(j.status),
      offers: Number(j.offers ?? 0),
    }));
  } catch (e) {
    console.error("[home] jobs failed:", e instanceof Error ? e.message : e);
    return [];
  }
});

const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/** Some posters type the range backwards ("$20-$17"): show it low to high. */
function budget(a: number | null, b: number | null) {
  const [lo, hi] = a !== null && b !== null && a > b ? [b, a] : [a, b];
  return budgetLabel({ budget_min: lo, budget_max: hi });
}
