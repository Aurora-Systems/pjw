import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ContentPage from "../../components/seo/ContentPage";
import JsonLd from "../../components/seo/JsonLd";
import { guides } from "../../lib/landing";
import { articleSchema, breadcrumbSchema, graph, SITE_URL } from "../../lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) return {};
  const url = `${SITE_URL}/blog/${g.slug}`;
  return {
    title: { absolute: g.title },
    description: g.description,
    alternates: { canonical: url },
    authors: [{ name: "Amen Ndoro", url: `${SITE_URL}/founder` }],
    openGraph: { title: g.title, description: g.description, url, type: "article", publishedTime: g.date, authors: ["Amen Ndoro"], images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: g.title, description: g.description, images: ["/og.jpg"] },
  };
}

export default async function GuideRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();
  const path = `/blog/${g.slug}`;
  const crumbs = [
    { name: "Guides", path: "/blog" },
    { name: g.h1, path },
  ];
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema(crumbs), articleSchema({ title: g.title, description: g.description, path, date: g.date }))} />
      <ContentPage
        crumbs={crumbs}
        h1={g.h1}
        lead={g.lead}
        meta={`By Amen Ndoro, founder of PocketJobs · ${g.readMinutes} minute read`}
        sections={g.sections}
        related={g.related}
      />
    </>
  );
}
