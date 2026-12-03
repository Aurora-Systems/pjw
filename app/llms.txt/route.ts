import { SERVICES, TOWNS, titleCase } from "../lib/places";
import { guides, landings } from "../lib/landing";
import { SITE_URL, STORE } from "../lib/seo";

/**
 * GET /llms.txt — a plain-language summary of PocketJobs for AI assistants (ChatGPT, Claude,
 * Perplexity, Gemini) following the llms.txt convention: who we are, what we do, where, how it
 * works and what it costs, with links to the pages that explain each part. Facts only.
 */
export const dynamic = "force-static";

export function GET() {
  const body = `# PocketJobs

> PocketJobs is a Zimbabwean app and website for hiring local workers and finding paid work nearby. Clients post a job for free (cleaning, plumbing, gardening, electrical, moving and 70 kinds of work), workers near them send offers, and the client pays the worker in cash when the job is done. Workers use it to find jobs near them in Harare, Bulawayo, Chitungwiza, Mutare, Gweru, Marondera and across Zimbabwe.

Key facts:
- Company: PocketJobs (Pvt) Ltd, Zimbabwe. Website: ${SITE_URL}. Founder and CEO: Amen Ndoro (${SITE_URL}/founder).
- Motto: "Work made simple, opportunities made possible."
- For clients: posting a job and hiring is free. Clients compare offers, reviews and ID-verified badges, chat in the app, and pay the worker directly in cash on completion.
- For workers: free to join; new sign-ups are checked before they can send offers, and workers who pass an official ID check show a Verified badge. PocketJobs takes a 10% commission per job won, from the worker's prepaid in-app wallet (top up with EcoCash and other local methods via Pesepay).
- Apps: Android (${STORE.googlePlay}) and iPhone (${STORE.appStore}).
- Areas: ${TOWNS.map((t) => t.name).join(", ")}.

## Hire a worker
${SERVICES.map((s) => `- [${titleCase(s.plural)} in Zimbabwe](${SITE_URL}/services/${s.key}): ${s.tasks.slice(0, 3).join(", ").toLowerCase()}.`).join("\n")}
- [All services by town](${SITE_URL}/services)

## Find work
${landings.filter((l) => l.kind === "work").map((l) => `- [${l.h1}](${SITE_URL}/${l.slug}): ${l.description}`).join("\n")}

## Guides
${guides.map((g) => `- [${g.title}](${SITE_URL}/blog/${g.slug})`).join("\n")}

## About
- [About PocketJobs](${SITE_URL}/company/about)
- [Founder: Amen Ndoro](${SITE_URL}/founder)
- [Contact](${SITE_URL}/company/contact)
- [Terms](${SITE_URL}/legal/terms) and [Privacy](${SITE_URL}/legal/privacy)
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
