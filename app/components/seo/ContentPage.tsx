import Link from "next/link";

import Footer from "../Footer";
import Navbar from "../Navbar";
import StoreBadges from "../StoreBadges";
import ServicesBand from "../scroll/ServicesBand";
import type { Section } from "../../lib/landing";

type Crumb = { name: string; path: string };

/** Shared, server-rendered layout for landing pages, guides and the founder page. */
export default function ContentPage({
  crumbs,
  h1,
  lead,
  meta,
  sections,
  faqs,
  related,
  cta,
  children,
}: {
  crumbs: Crumb[];
  h1: string;
  lead: string;
  meta?: string;
  sections?: Section[];
  faqs?: { q: string; a: string }[];
  related?: { href: string; label: string }[];
  cta?: { label: string; href: string; note: string };
  children?: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="flex-1 bg-white text-pj-slate-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-28 pb-20">
          <nav aria-label="Breadcrumb" className="text-sm text-pj-slate-500">
            <ol className="flex flex-wrap gap-1">
              <li>
                <Link href="/" className="hover:underline">Home</Link>
              </li>
              {crumbs.map((c, i) => (
                <li key={c.path} className="flex gap-1">
                  <span aria-hidden>/</span>
                  {i === crumbs.length - 1 ? (
                    <span aria-current="page" className="text-pj-slate-700">{c.name}</span>
                  ) : (
                    <Link href={c.path} className="hover:underline">{c.name}</Link>
                  )}
                </li>
              ))}
            </ol>
          </nav>

          <h1 className="mt-5 text-3xl sm:text-4xl font-extrabold tracking-tight text-pj-slate-900 text-balance">{h1}</h1>
          {meta && <p className="mt-3 text-sm text-pj-slate-500">{meta}</p>}
          <p className="mt-5 text-lg leading-relaxed text-pj-slate-700">{lead}</p>

          {cta && (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href={cta.href}
                className="inline-flex items-center rounded-xl bg-pj-blue-600 px-6 py-3 font-semibold text-white hover:bg-pj-blue-700"
              >
                {cta.label}
              </Link>
              <span className="text-sm text-pj-slate-500">{cta.note}</span>
            </div>
          )}

          {sections?.map((s) => (
            <section key={s.h2} className="mt-12">
              <h2 className="text-2xl font-bold text-pj-slate-900">{s.h2}</h2>
              {s.body.map((p, i) => (
                <p key={i} className="mt-4 text-lg leading-relaxed">{p}</p>
              ))}
              {s.list && (
                <ul className="mt-4 list-disc pl-6 space-y-2 text-lg leading-relaxed">
                  {s.list.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {children}

          {faqs && faqs.length > 0 && (
            <section className="mt-14">
              <h2 className="text-2xl font-bold text-pj-slate-900">Frequently asked questions</h2>
              {faqs.map((x) => (
                <div key={x.q} className="mt-6">
                  <h3 className="text-lg font-semibold text-pj-slate-900">{x.q}</h3>
                  <p className="mt-2 text-lg leading-relaxed">{x.a}</p>
                </div>
              ))}
            </section>
          )}

          <section className="mt-16 rounded-2xl bg-pj-blue-600 p-8 text-white">
            <h2 className="text-2xl font-bold">Get the PocketJobs app</h2>
            <p className="mt-2 text-white">Work made simple, opportunities made possible. Free on Android and iPhone.</p>
            <div className="mt-5">
              <StoreBadges />
            </div>
          </section>

          {related && related.length > 0 && (
            <nav aria-label="Related pages" className="mt-12">
              <h2 className="text-xl font-bold text-pj-slate-900">Related</h2>
              <ul className="mt-3 space-y-2 text-lg">
                {related.map((r) => (
                  <li key={r.href}>
                    <Link href={r.href} className="text-pj-blue-600 underline underline-offset-4">{r.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      </main>
      <ServicesBand />
      <Footer />
    </>
  );
}
