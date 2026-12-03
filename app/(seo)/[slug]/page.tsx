import type { Metadata } from "next";
import { notFound } from "next/navigation";

import ContentPage from "../../components/seo/ContentPage";
import JsonLd from "../../components/seo/JsonLd";
import { landings } from "../../lib/landing";
import { breadcrumbSchema, faqSchema, graph, serviceSchema, SITE_URL } from "../../lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return landings.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const l = landings.find((x) => x.slug === slug);
  if (!l) return {};
  const url = `${SITE_URL}/${l.slug}`;
  return {
    title: { absolute: l.title },
    description: l.description,
    alternates: { canonical: url },
    openGraph: { title: l.title, description: l.description, url, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: l.title, description: l.description, images: ["/og.jpg"] },
  };
}

export default async function LandingRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = landings.find((x) => x.slug === slug);
  if (!l) notFound();
  const path = `/${l.slug}`;
  const crumbs = [{ name: l.h1, path }];
  const nodes: object[] = [breadcrumbSchema(crumbs), faqSchema(l.faqs)];
  if (l.service) nodes.push(serviceSchema({ name: l.service.name, serviceType: l.service.type, city: l.service.city, path, description: l.description }));
  return (
    <>
      <JsonLd data={graph(...nodes)} />
      <ContentPage
        crumbs={crumbs}
        h1={l.h1}
        lead={l.lead}
        sections={l.sections}
        faqs={l.faqs}
        related={l.related}
        cta={
          l.kind === "hire"
            ? { label: "Post a job for free", href: "/signup", note: "Free to post. Pay the provider in cash when the job is done." }
            : { label: "Start earning", href: "/signup", note: "Free to join. ID verification required before you send offers." }
        }
      />
    </>
  );
}
