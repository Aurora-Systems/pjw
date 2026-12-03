import type { Metadata } from "next";
import Link from "next/link";

import ContentPage from "../components/seo/ContentPage";
import JsonLd from "../components/seo/JsonLd";
import { LANDING_FOR, SERVICES, TOWNS, titleCase } from "../lib/places";
import { breadcrumbSchema, graph, SITE_URL } from "../lib/seo";

const title = "Hire Local Services in Zimbabwe | All Services | PocketJobs";
const description =
  "Cleaners, plumbers, electricians, gardeners, movers, builders and more in Harare, Bulawayo and across Zimbabwe. Reviewed local workers, free to post, pay cash.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${SITE_URL}/services` },
  openGraph: { title, description, url: `${SITE_URL}/services`, type: "website", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
};

export default function ServicesHub() {
  const crumbs = [{ name: "Services", path: "/services" }];
  const itemList = {
    "@type": "ItemList",
    name: "Services on PocketJobs",
    itemListElement: SERVICES.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: titleCase(s.plural),
      url: `${SITE_URL}/services/${s.key}`,
    })),
  };
  return (
    <>
      <JsonLd data={graph(breadcrumbSchema(crumbs), itemList)} />
      <ContentPage
        crumbs={crumbs}
        h1="Hire trusted local workers in Zimbabwe"
        lead="Choose a service to see workers, real prices and recent jobs in your town. Posting a job is free, and you pay the worker in cash when it is done."
        cta={{ label: "Post a job for free", href: "/signup", note: "Free for clients." }}
      >
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">All services</h2>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-lg">
            {SERVICES.map((s) => (
              <li key={s.key}>
                <Link href={`/services/${s.key}`} className="text-pj-blue-600 underline underline-offset-4">
                  {titleCase(s.plural)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">Popular in your town</h2>
          {TOWNS.filter((t) => t.major).map((t) => (
            <div key={t.key} className="mt-5">
              <h3 className="text-lg font-semibold text-pj-slate-900">{t.name}</h3>
              <p className="mt-1 text-pj-slate-600 leading-relaxed">
                {SERVICES.slice(0, 8).map((s, i) => (
                  <span key={s.key}>
                    {i > 0 && " · "}
                    <Link href={LANDING_FOR[`${s.key}/${t.key}`] ?? `/services/${s.key}/${t.key}`} className="text-pj-blue-600 hover:underline">
                      {titleCase(s.plural)}
                    </Link>
                  </span>
                ))}
              </p>
            </div>
          ))}
        </section>
      </ContentPage>
    </>
  );
}
