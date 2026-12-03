import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import ContentPage from "../../../components/seo/ContentPage";
import JsonLd from "../../../components/seo/JsonLd";
import LocalPanel from "../../../components/seo/LocalPanel";
import { hasLocalSignal, localStats } from "../../../lib/localStats";
import { LANDING_FOR, SERVICES, TOWNS, serviceByKey, titleCase, townByKey } from "../../../lib/places";
import { breadcrumbSchema, faqSchema, graph, serviceSchema, SITE_URL } from "../../../lib/seo";

/** Rendered on first visit, then cached and refreshed every 6 hours (live numbers stay current). */
export const revalidate = 21600;
export const dynamicParams = true;
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ service: string; city: string }> };

function resolve(serviceKey: string, cityKey: string) {
  const service = serviceByKey(serviceKey);
  const town = townByKey(cityKey);
  return service && town ? { service, town } : null;
}

const copy = (service: NonNullable<ReturnType<typeof serviceByKey>>, town: NonNullable<ReturnType<typeof townByKey>>) => {
  const Plural = titleCase(service.plural);
  return {
    title: `${Plural} in ${town.name} | Verified, Book Today | PocketJobs`.slice(0, 70),
    h1: `${Plural} in ${town.name}`,
    description: `Hire ID-verified ${service.plural} in ${town.name}. Post your job free, compare offers and reviews, pay in cash when it's done. ${town.areas.slice(0, 3).join(", ")} and more.`.slice(0, 158),
    lead: `Need a ${service.singular} in ${town.name}? Post your job on PocketJobs for free and ${service.plural} near you send their price. Compare their reviews and ID-verified badges, chat in the app, and pay the worker in cash only when the job is done.`,
  };
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { service: sk, city: ck } = await params;
  const r = resolve(sk, ck);
  if (!r) return {};
  const { service, town } = r;
  const c = copy(service, town);
  const url = `${SITE_URL}/services/${service.key}/${town.key}`;
  const stats = await localStats(service, town);
  // Small towns with no workers or jobs yet stay out of the index (no thin pages); they still help users.
  const index = town.major || hasLocalSignal(stats);
  return {
    title: { absolute: c.title },
    description: c.description,
    alternates: { canonical: url },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: { title: c.title, description: c.description, url, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: c.title, description: c.description, images: ["/og.jpg"] },
  };
}

export default async function ServiceTownPage({ params }: Params) {
  const { service: sk, city: ck } = await params;
  const r = resolve(sk, ck);
  if (!r) notFound();
  const { service, town } = r;
  // A hand-written landing page already covers this pair: send people (and Google) there.
  const landing = LANDING_FOR[`${service.key}/${town.key}`];
  if (landing) permanentRedirect(landing);

  const c = copy(service, town);
  const stats = await localStats(service, town);
  const path = `/services/${service.key}/${town.key}`;
  const crumbs = [
    { name: "Services", path: "/services" },
    { name: titleCase(service.plural), path: `/services/${service.key}` },
    { name: town.name, path },
  ];
  const faqs = [
    {
      q: `How do I hire a ${service.singular} in ${town.name}?`,
      a: `Post your job on PocketJobs (free, about a minute). ${titleCase(service.plural)} near ${town.name} send offers with their price. Compare reviews and verified badges, chat, then hire the one you want.`,
    },
    {
      q: `How much does a ${service.singular} cost in ${town.name}?`,
      a: stats.price
        ? `On PocketJobs, most people paid $${stats.price.low} to $${stats.price.high} (typical $${stats.price.typical}), based on ${stats.price.sample} real hires${stats.price.scope === "town" ? ` in ${town.name}` : " across Zimbabwe"}. It depends on ${service.priceFactors.join(", ").toLowerCase()}.`
        : `It depends on ${service.priceFactors.join(", ").toLowerCase()}. Post your job free and compare the prices workers offer before you choose.`,
    },
    {
      q: "How do I pay?",
      a: "You pay the worker directly in cash when the job is done. Posting a job and hiring on PocketJobs is free for clients.",
    },
    {
      q: `Are the ${service.plural} verified?`,
      a: "Workers must verify their identity before they can send offers. Look for the verified shield on their profile, and read reviews from people who hired them through PocketJobs.",
    },
    {
      q: `Which areas of ${town.name} do you cover?`,
      a: `All of ${town.name}, including ${town.areas.join(", ")}. Choose your suburb when you post and workers nearest to you are alerted first.`,
    },
  ];
  const otherServices = SERVICES.filter((s) => s.key !== service.key).slice(0, 8);
  const otherTowns = TOWNS.filter((t) => t.key !== town.key && t.major);

  return (
    <>
      <JsonLd
        data={graph(
          breadcrumbSchema(crumbs),
          faqSchema(faqs),
          serviceSchema({ name: `${titleCase(service.plural)} in ${town.name}`, serviceType: titleCase(service.singular), city: town.name, path, description: c.description })
        )}
      />
      <ContentPage
        crumbs={crumbs}
        h1={c.h1}
        lead={c.lead}
        cta={{ label: "Post a job for free", href: "/signup", note: "Free to post. Pay the worker in cash when the job is done." }}
        sections={[
          { h2: `What ${service.plural} in ${town.name} can do for you`, body: [`Common jobs people post on PocketJobs:`], list: service.tasks },
          { h2: `Before you hire a ${service.singular}`, body: ["A few checks that help the job go well:"], list: service.checks },
          { h2: "What affects the price", body: ["Workers set their own prices. These usually make the biggest difference:"], list: service.priceFactors },
          {
            h2: `Areas we cover in ${town.name}`,
            body: [`${titleCase(service.plural)} on PocketJobs work across ${town.name}${town.province !== town.name ? ` (${town.province})` : ""}, including ${town.areas.join(", ")}.`],
          },
        ]}
        faqs={faqs}
        related={[
          { href: `/services/${service.key}`, label: `${titleCase(service.plural)} in other towns` },
          ...otherTowns.slice(0, 4).map((t) => ({ href: `/services/${service.key}/${t.key}`, label: `${titleCase(service.plural)} in ${t.name}` })),
          ...otherServices.slice(0, 4).map((s) => ({ href: `/services/${s.key}/${town.key}`, label: `${titleCase(s.plural)} in ${town.name}` })),
          { href: "/blog/stay-safe-hiring-someone-online", label: "How to stay safe when hiring someone online" },
        ]}
      >
        <LocalPanel stats={stats} plural={service.plural} place={town.name} />
      </ContentPage>
    </>
  );
}
