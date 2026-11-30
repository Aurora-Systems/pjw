import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign Up Free",
  description:
    "Join PocketJobs free. Hire verified local help in Zimbabwe, or sign up as a provider and find paid work near you.",
  alternates: { canonical: "/signup" },
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
