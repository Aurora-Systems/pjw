import type { Metadata } from "next";

import HomeClient from "./HomeClient";
import { homeJobs } from "./lib/homeJobs";
import { homeStats } from "./lib/homeStats";
import { guides } from "./lib/landing";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Real counts and recent jobs for the home page, refreshed every 6 hours.
export const revalidate = 21600;

export default async function Home() {
  const [stats, jobs] = await Promise.all([homeStats(), homeJobs()]);
  const guideCards = guides.map((g) => ({ slug: g.slug, h1: g.h1, readMinutes: g.readMinutes }));
  return <HomeClient stats={stats} jobs={jobs} guides={guideCards} />;
}
