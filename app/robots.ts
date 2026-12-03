import type { MetadataRoute } from "next";

import { SITE_URL } from "./lib/seo";

/**
 * Public marketing pages are crawlable. Logged-in app screens, the API and auth flows are not.
 * "/jobs$" and "/jobs/" (not "/jobs"): a bare "/jobs" prefix would also block the public
 * /jobs-in-harare, /jobs-in-marondera and /jobs-in-zimbabwe landing pages.
 */
const PRIVATE = [
  "/api/", "/auth/", "/verify/", "/payment/", "/unsubscribe",
  "/account", "/admin", "/bookings", "/browse", "/dashboard", "/earnings", "/hiring", "/jobs$", "/jobs/",
  "/messages", "/my-bids", "/onboarding", "/post-job", "/profile", "/schedule", "/work",
];

/**
 * Search and AI assistants we want to read the public site, named explicitly so a future blanket
 * rule can't shut them out by accident. Bing feeds ChatGPT search and Copilot; the others are the
 * crawlers behind ChatGPT, Claude, Perplexity, Gemini and Apple Intelligence.
 */
const AI_AND_SEARCH = [
  "Googlebot", "Bingbot", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot", "Applebot-Extended", "DuckDuckBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_AND_SEARCH, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
