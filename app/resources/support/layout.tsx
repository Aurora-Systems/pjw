import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help and Support",
  description:
    "Get help with PocketJobs: posting a job, sending offers, ID verification, your wallet, payments and your account.",
  alternates: { canonical: "/resources/support" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
