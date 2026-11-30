import type { MetadataRoute } from "next";

import { SITE_URL } from "./lib/seo";

/** Public marketing pages are crawlable. Logged-in app screens, the API and auth flows are not. */
const PRIVATE = [
  "/api/", "/auth/", "/verify/", "/payment/", "/unsubscribe",
  "/account", "/admin", "/bookings", "/browse", "/dashboard", "/earnings", "/hiring", "/jobs",
  "/messages", "/my-bids", "/onboarding", "/post-job", "/profile", "/schedule", "/work",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
