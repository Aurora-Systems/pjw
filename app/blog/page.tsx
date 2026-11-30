import type { Metadata } from "next";
import Link from "next/link";

import ContentPage from "../components/seo/ContentPage";
import JsonLd from "../components/seo/JsonLd";
import { guides } from "../lib/landing";
import { breadcrumbSchema, graph, SITE_URL } from "../lib/seo";

const title = "PocketJobs Guides: Hiring and Earning in Zimbabwe";
const description = "Practical guides for hiring cleaners, plumbers and handymen in Zimbabwe, and for earning money from your skills. From the PocketJobs team.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: { title, description, url: `${SITE_URL}/blog`, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
};

export default function GuidesIndex() {
  const crumbs = [{ name: "Guides", path: "/blog" }];
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema(crumbs))} />
      <ContentPage
        crumbs={crumbs}
        h1="Guides for hiring and earning in Zimbabwe"
        lead="Straight answers from the PocketJobs team: how to hire people you can trust, and how to turn your skills into steady income."
      >
        <ul className="mt-10 space-y-10">
          {guides.map((g) => (
            <li key={g.slug}>
              <h2 className="text-2xl font-bold text-pj-slate-900">
                <Link href={`/blog/${g.slug}`} className="hover:underline underline-offset-4">{g.h1}</Link>
              </h2>
              <p className="mt-2 text-lg leading-relaxed">{g.description}</p>
              <p className="mt-1 text-sm text-pj-slate-500">{g.readMinutes} minute read</p>
            </li>
          ))}
        </ul>
      </ContentPage>
    </>
  );
}
