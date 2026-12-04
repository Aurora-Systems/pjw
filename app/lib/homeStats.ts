import { cache } from "react";
import { sql } from "@/lib/db";

export type HomeStats = { people: number; workers: number; jobs: number; reviews: number };

/**
 * Real, site-wide counts for the home page trust row. Rounded down for display by the caller
 * ("490+"), never inflated. Any database error returns null and the row is simply not shown.
 */
export const homeStats = cache(async (): Promise<HomeStats | null> => {
  try {
    const [r] = await sql`
      SELECT
        (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL)::int AS people,
        (SELECT COUNT(*) FROM provider_profiles pp JOIN users u ON u.id = pp.user_id WHERE u.deleted_at IS NULL)::int AS workers,
        (SELECT COUNT(*) FROM jobs)::int AS jobs,
        (SELECT COUNT(*) FROM reviews)::int AS reviews
    `;
    return { people: r.people, workers: r.workers, jobs: r.jobs, reviews: r.reviews };
  } catch (e) {
    console.error("[home] stats failed:", e instanceof Error ? e.message : e);
    return null;
  }
});
