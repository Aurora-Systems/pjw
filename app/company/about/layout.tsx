import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About PocketJobs",
  description:
    "PocketJobs is a hyper-local gig and service marketplace in Zimbabwe, founded in Marondera on 15 November 2025 by Amen Ndoro.",
  alternates: { canonical: "/company/about" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
