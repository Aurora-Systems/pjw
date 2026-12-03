import type { MetadataRoute } from "next";

import { guides, landings } from "./lib/landing";
import { LANDING_FOR, SERVICES, TOWNS } from "./lib/places";
import { SITE_URL } from "./lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" = "monthly") => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    page("", 1, "weekly"),
    ...landings.map((l) => page(`/${l.slug}`, 0.9, "weekly")),
    page("/services", 0.9, "weekly"),
    ...SERVICES.map((s) => page(`/services/${s.key}`, 0.8, "weekly")),
    // Major towns only: smaller towns are indexed by the page itself once they have real activity.
    ...SERVICES.flatMap((s) =>
      TOWNS.filter((t) => t.major && !LANDING_FOR[`${s.key}/${t.key}`]).map((t) => page(`/services/${s.key}/${t.key}`, 0.8, "weekly"))
    ),
    page("/founder", 0.8),
    page("/company/about", 0.7),
    page("/blog", 0.7, "weekly"),
    ...guides.map((g) => page(`/blog/${g.slug}`, 0.7)),
    page("/company/contact", 0.5),
    page("/resources/support", 0.5),
    page("/legal/privacy", 0.3),
    page("/legal/terms", 0.3),
  ];
}
