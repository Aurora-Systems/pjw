import type { Metadata } from "next";

import HomeClient from "./HomeClient";
import { homeStats } from "./lib/homeStats";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Real counts for the "Get any job done" panel, refreshed every 6 hours.
export const revalidate = 21600;

export default async function Home() {
  const stats = await homeStats();
  return <HomeClient stats={stats} />;
}
