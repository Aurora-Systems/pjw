import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import ContentPage from "../components/seo/ContentPage";
import JsonLd from "../components/seo/JsonLd";
import { breadcrumbSchema, FOUNDER_PHOTO, graph, PERSON_SAME_AS, personSchema, SITE_URL } from "../lib/seo";

const title = "Amen Ndoro, Founder & CEO of PocketJobs and Amey AI";
const description =
  "Amen Ndoro is the Zimbabwean software developer from Marondera who founded PocketJobs on 15 November 2025. Read his story and find his profiles.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${SITE_URL}/founder` },
  openGraph: { title, description, url: `${SITE_URL}/founder`, type: "profile", firstName: "Amen", lastName: "Ndoro", images: [{ url: "/og.jpg", width: 1200, height: 630 }] },
  twitter: { card: "summary", title, description },
};

const ventures = [
  { name: "PocketJobs", role: "Founder & CEO", href: SITE_URL, text: "A hyper-local gig and service marketplace for Zimbabwe, founded in Marondera on 15 November 2025." },
  { name: "Amey AI", role: "Founder & CEO", href: "https://ameyai.app", text: "A scam protection and companion app, with extra care for older people." },
  { name: "Kesera Technologies", role: "Founder & CEO", href: "https://keseratech.com", text: "AI and automation for African businesses, including AgriSera for agriculture." },
  { name: "BikerDash", role: "CTO", href: null, text: "Technology lead." },
  { name: "Naturo Wellness", role: "CTO", href: null, text: "Technology lead." },
];

export default function FounderPage() {
  const crumbs = [{ name: "Founder: Amen Ndoro", path: "/founder" }];
  const profile = { "@type": "ProfilePage", "@id": `${SITE_URL}/founder#profile`, url: `${SITE_URL}/founder`, name: title, mainEntity: personSchema() };
  return (
    <>
      <JsonLd data={graph(profile, breadcrumbSchema(crumbs))} />
      <ContentPage
        crumbs={crumbs}
        h1="Amen Ndoro, founder of PocketJobs"
        lead="Amen Kudakwashe Ndoro is a software developer and entrepreneur from Marondera, Zimbabwe. He founded PocketJobs on 15 November 2025, and is also the Founder & CEO of Amey AI and Kesera Technologies, and CTO of BikerDash and Naturo Wellness."
      >
        {FOUNDER_PHOTO && (
          <Image src={FOUNDER_PHOTO} alt="Amen Ndoro, Founder & CEO of PocketJobs and Amey AI" width={800} height={800} className="mt-10 w-64 h-auto rounded-2xl object-cover" />
        )}
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">Why Amen started PocketJobs</h2>
          <p className="mt-4 text-lg leading-relaxed">
            In Marondera, as in every Zimbabwean town, there are skilled people looking for work and households looking for help, and the two rarely find each other beyond word of mouth. PocketJobs puts both sides on one app: post a job for free, get offers from verified people nearby, and pay in cash when the work is done.
          </p>
          <p className="mt-4 text-lg leading-relaxed">Work made simple, opportunities made possible.</p>
        </section>
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">Companies Amen leads</h2>
          <ul className="mt-4 space-y-5">
            {ventures.map((v) => (
              <li key={v.name}>
                <h3 className="text-lg font-semibold text-pj-slate-900">
                  {v.href ? <a href={v.href} className="text-pj-blue-600 underline underline-offset-4">{v.name}</a> : v.name}
                  <span className="font-normal">, {v.role}</span>
                </h3>
                <p className="mt-1 text-lg leading-relaxed">{v.text}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">Find Amen online</h2>
          <ul className="mt-4 space-y-2 text-lg">
            {PERSON_SAME_AS.map((u) => (
              <li key={u}>
                <a href={u} rel="me" className="text-pj-blue-600 underline underline-offset-4">{u.replace(/^https?:\/\/(www\.)?/, "")}</a>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-lg">
            Read his <Link href="/blog" className="text-pj-blue-600 underline underline-offset-4">guides to hiring and earning in Zimbabwe</Link>.
          </p>
        </section>
      </ContentPage>
    </>
  );
}
