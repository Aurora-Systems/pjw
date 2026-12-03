import { cache } from "react";
import { sql } from "@/lib/db";
import { maskContactInfo } from "@/lib/moderation";
import { publicArea } from "@/lib/publicJob";
import type { Service, Town } from "./places";

/** Workers "in" a town: their saved town matches, or their base is within this radius of its centre. */
const RADIUS_KM = 30;
/** Fewer real hires than this and we don't show a price range (it would be noise). */
const MIN_PRICE_SAMPLE = 5;

export type LocalStats = {
  workers: number;
  verified: number;
  rating: number | null; // average provider rating where they have reviews
  ratedWorkers: number;
  jobs30d: number;
  completed: number;
  price: { low: number; typical: number; high: number; sample: number; scope: "town" | "national" } | null;
  recent: { title: string; area: string | null; status: string; created_at: string }[];
};

const EMPTY: LocalStats = { workers: 0, verified: 0, rating: null, ratedWorkers: 0, jobs30d: 0, completed: 0, price: null, recent: [] };

const dist = (latCol: string, lngCol: string) => `
  6371 * acos(least(1, greatest(-1,
    cos(radians($2::float8)) * cos(radians(${latCol})) * cos(radians(${lngCol}) - radians($3::float8))
    + sin(radians($2::float8)) * sin(radians(${latCol})))))`;

/**
 * Live, public-safe numbers for one service in one town. No names, photos or contact details:
 * counts, an average rating, a price range from real hires, and recent job titles with contact
 * details masked and the area reduced to a suburb/town. Cached per request (page + metadata share it).
 * Any database error returns empty stats so the page still renders.
 */
export const localStats = cache(async (service: Service, town: Town | null): Promise<LocalStats> => {
  try {
    const slugs = service.slugs;
    const lat = town?.lat ?? null;
    const lng = town?.lng ?? null;
    const name = town?.name ?? null;
    const inTown = (latCol: string, lngCol: string, textCol: string) =>
      `($2::float8 IS NULL OR ${textCol} ILIKE '%' || $4 || '%' OR (${latCol} IS NOT NULL AND ${dist(latCol, lngCol)} <= ${RADIUS_KM}))`;

    const [w, j, p, r] = await Promise.all([
      sql.query(
        `SELECT COUNT(*)::int AS workers,
                COUNT(*) FILTER (WHERE u.didit_status ILIKE 'approved')::int AS verified,
                AVG(NULLIF(pp.rating, 0)) FILTER (WHERE pp.reviews_count > 0) AS rating,
                COUNT(*) FILTER (WHERE pp.reviews_count > 0)::int AS rated
         FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
         WHERE u.deleted_at IS NULL AND u.role = 'provider'
           AND (pp.primary_category = ANY($1::text[])
                OR EXISTS (SELECT 1 FROM provider_services s WHERE s.provider_id = pp.user_id AND s.category = ANY($1::text[])))
           -- A saved map location wins; the town text (users.city, which defaults to Harare) is only a fallback.
           AND ($2::float8 IS NULL
                OR (pp.lat IS NOT NULL AND ${dist("pp.lat", "pp.lng")} <= ${RADIUS_KM})
                OR (pp.lat IS NULL AND COALESCE(u.city, '') ILIKE '%' || $4 || '%'))`,
        [slugs, lat, lng, name]
      ),
      sql.query(
        `SELECT COUNT(*) FILTER (WHERE j.created_at > now() - interval '30 days')::int AS jobs30d,
                COUNT(*) FILTER (WHERE j.status = 'completed')::int AS completed
         FROM jobs j JOIN users u ON u.id = j.customer_id
         WHERE u.deleted_at IS NULL AND j.category = ANY($1::text[])
           AND ${inTown("j.lat", "j.lng", "COALESCE(j.location, '')")}`,
        [slugs, lat, lng, name]
      ),
      sql.query(
        `SELECT COUNT(*)::int AS n,
                COUNT(*) FILTER (WHERE ${inTown("j.lat", "j.lng", "COALESCE(j.location, '')")})::int AS n_town,
                percentile_cont(0.25) WITHIN GROUP (ORDER BY b.total) AS p25,
                percentile_cont(0.5)  WITHIN GROUP (ORDER BY b.total) AS p50,
                percentile_cont(0.75) WITHIN GROUP (ORDER BY b.total) AS p75,
                percentile_cont(0.25) WITHIN GROUP (ORDER BY b.total) FILTER (WHERE ${inTown("j.lat", "j.lng", "COALESCE(j.location, '')")}) AS t25,
                percentile_cont(0.5)  WITHIN GROUP (ORDER BY b.total) FILTER (WHERE ${inTown("j.lat", "j.lng", "COALESCE(j.location, '')")}) AS t50,
                percentile_cont(0.75) WITHIN GROUP (ORDER BY b.total) FILTER (WHERE ${inTown("j.lat", "j.lng", "COALESCE(j.location, '')")}) AS t75
         FROM bookings b JOIN jobs j ON j.id = b.job_id
         WHERE b.status <> 'cancelled' AND b.total > 0 AND j.category = ANY($1::text[])
           AND b.created_at > now() - interval '365 days'`,
        [slugs, lat, lng, name]
      ),
      sql.query(
        `SELECT j.title, j.location, j.status, j.created_at
         FROM jobs j JOIN users u ON u.id = j.customer_id
         WHERE u.deleted_at IS NULL AND j.category = ANY($1::text[]) AND j.status <> 'cancelled'
           AND j.created_at > now() - interval '120 days'
           AND ${inTown("j.lat", "j.lng", "COALESCE(j.location, '')")}
         ORDER BY j.created_at DESC
         LIMIT 6`,
        [slugs, lat, lng, name]
      ),
    ]);

    const pr = p[0];
    let price: LocalStats["price"] = null;
    if (pr && town && Number(pr.n_town) >= MIN_PRICE_SAMPLE) {
      price = { low: Math.round(Number(pr.t25)), typical: Math.round(Number(pr.t50)), high: Math.round(Number(pr.t75)), sample: Number(pr.n_town), scope: "town" };
    } else if (pr && Number(pr.n) >= MIN_PRICE_SAMPLE) {
      price = { low: Math.round(Number(pr.p25)), typical: Math.round(Number(pr.p50)), high: Math.round(Number(pr.p75)), sample: Number(pr.n), scope: "national" };
    }

    return {
      workers: Number(w[0]?.workers ?? 0),
      verified: Number(w[0]?.verified ?? 0),
      rating: w[0]?.rating == null ? null : Math.round(Number(w[0].rating) * 10) / 10,
      ratedWorkers: Number(w[0]?.rated ?? 0),
      jobs30d: Number(j[0]?.jobs30d ?? 0),
      completed: Number(j[0]?.completed ?? 0),
      price,
      recent: r.map((x) => ({
        title: maskContactInfo(String(x.title)),
        area: publicArea(x.location as string | null),
        status: String(x.status),
        created_at: new Date(x.created_at as string).toISOString(),
      })),
    };
  } catch (e) {
    console.error("[seo] localStats failed:", e instanceof Error ? e.message : e);
    return EMPTY;
  }
});

/** A page earns a place in Google's index when it has real local activity (or it is a major town). */
export const hasLocalSignal = (s: LocalStats) => s.workers > 0 || s.jobs30d > 0 || s.completed > 0;
