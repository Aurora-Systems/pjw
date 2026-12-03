import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact the PocketJobs team in Zimbabwe with questions about hiring, finding work, payments or your account. We reply fast.",
  alternates: { canonical: "/company/contact" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
