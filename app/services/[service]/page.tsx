import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ContentPage from "../../components/seo/ContentPage";
import JsonLd from "../../components/seo/JsonLd";
import LocalPanel from "../../components/seo/LocalPanel";
import { localStats } from "../../lib/localStats";
import { LANDING_FOR, SERVICES, TOWNS, serviceByKey, titleCase } from "../../lib/places";
import { breadcrumbSchema, faqSchema, graph, SITE_URL } from "../../lib/seo";

export const revalidate = 21600;
export const dynamicParams = false;
export function generateStaticParams() {
  return SERVICES.map((s) => ({ service: s.key }));
}

type Params = { params: Promise<{ service: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { service: sk } = await params;
  const s = serviceByKey(sk);
  if (!s) return {};
  const title = `${titleCase(s.plural)} in Zimbabwe | Verified, Near You | PocketJobs`.slice(0, 70);
  const description = `Hire ID-verified ${s.plural} in Harare, Bulawayo, Chitungwiza, Mutare, Gweru and across Zimbabwe. Post free, compare offers, pay cash when done.`.slice(0, 158);
  const url = `${SITE_URL}/services/${s.key}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
  };
}

const townHref = (serviceKey: string, townKey: string) => LANDING_FOR[`${serviceKey}/${townKey}`] ?? `/services/${serviceKey}/${townKey}`;

export default async function ServicePage({ params }: Params) {
  const { service: sk } = await params;
  const s = serviceByKey(sk);
  if (!s) notFound();
  const stats = await localStats(s, null);
  const path = `/services/${s.key}`;
  const crumbs = [
    { name: "Services", path: "/services" },
    { name: titleCase(s.plural), path },
  ];
  const faqs = [
    { q: `How do I find a good ${s.singular}?`, a: `Post your job free on PocketJobs. ${titleCase(s.plural)} near you send offers; compare their reviews, photos and verified badges before you hire.` },
    { q: "Is PocketJobs free for clients?", a: "Yes. Posting a job and hiring is free. You pay the worker directly in cash when the job is done." },
  ];
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema(crumbs), faqSchema(faqs))} />
      <ContentPage
        crumbs={crumbs}
        h1={`${titleCase(s.plural)} in Zimbabwe`}
        lead={`Find ID-verified ${s.plural} near you on PocketJobs. Post your job for free, get offers, compare reviews and pay in cash when the work is done. Choose your town:`}
        cta={{ label: "Post a job for free", href: "/signup", note: "Works across Zimbabwe." }}
        sections={[{ h2: `Jobs ${s.plural} do`, body: ["Common jobs people post:"], list: s.tasks }]}
        faqs={faqs}
        related={SERVICES.filter((x) => x.key !== s.key).slice(0, 10).map((x) => ({ href: `/services/${x.key}`, label: titleCase(x.plural) }))}
      >
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">{titleCase(s.plural)} by town</h2>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-lg">
            {TOWNS.map((t) => (
              <li key={t.key}>
                <Link href={townHref(s.key, t.key)} className="text-pj-blue-600 underline underline-offset-4">
                  {titleCase(s.plural)} in {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <LocalPanel stats={stats} plural={s.plural} place="Zimbabwe" />
      </ContentPage>
    </>
  );
}
