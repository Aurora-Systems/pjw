import Link from "next/link";

import Footer from "../Footer";
import Navbar from "../Navbar";
import StoreBadges from "../StoreBadges";
import ServicesBand from "../scroll/ServicesBand";
import type { Section } from "../../lib/landing";
import { src, type PhotoKey } from "../../lib/photos";

type Crumb = { name: string; path: string };

/** A photo that fits the page, picked from words in its title and address. */
const PHOTO_FOR: [RegExp, PhotoKey][] = [
  [/clean|laundry|maid/i, "mopping"],
  [/plumb|geyser|borehole/i, "pipes"],
  [/electric|solar/i, "electrician"],
  [/garden|landscap|grass/i, "gardener"],
  [/handy|repair|odd job/i, "uniform"],
  [/paint/i, "signPainter"],
  [/carpent|wood|furniture/i, "carpenter"],
  [/build|roof|tile|construct/i, "roofers"],
  [/mov|deliver|driv|load/i, "movers"],
  [/mechanic|car|tyre/i, "bikeMechanic"],
  [/hair|barber|beauty/i, "barber"],
  [/safe|stay safe|online/i, "womanPhone"],
  [/job|work|earn|gig|hustle|provider|freelanc/i, "hardHatInHand"],
  [/founder|about|company/i, "hardHats"],
];

function photoFor(text: string): PhotoKey {
  return PHOTO_FOR.find(([re]) => re.test(text))?.[1] ?? "manPhone";
}

const Tick = () => (
  <svg viewBox="0 0 24 24" className="mt-1 h-5 w-5 flex-none text-pj-blue-600" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" strokeWidth="2" />
    <path d="m7.5 12.5 3 3 6-6.5" />
  </svg>
);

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
  const photo = photoFor(`${h1} ${crumbs.map((c) => c.path).join(" ")}`);
  const forWorkers = /job|work|earn|gig|hustle|provider/i.test(h1);

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-white text-pj-slate-800">
        {/* ── Hero panel ── */}
        <div className="px-3 sm:px-6 lg:px-8 pt-20 sm:pt-24">
          <header className="relative max-w-[1240px] mx-auto overflow-hidden rounded-[28px] bg-[#0B1A55] text-white grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="absolute -left-24 -bottom-24 h-72 w-72 rounded-full bg-pj-blue-600/30 blur-2xl" aria-hidden="true" />
            <div className="relative px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16 flex flex-col justify-center">
              <nav aria-label="Breadcrumb" className="text-sm text-blue-200/80">
                <ol className="flex flex-wrap gap-1">
                  <li>
                    <Link href="/" className="hover:text-white">Home</Link>
                  </li>
                  {crumbs.map((c, i) => (
                    <li key={c.path} className="flex gap-1">
                      <span aria-hidden>/</span>
                      {i === crumbs.length - 1 ? (
                        <span aria-current="page" className="text-white">{c.name}</span>
                      ) : (
                        <Link href={c.path} className="hover:text-white">{c.name}</Link>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>

              <h1 className="mt-5 font-display text-[44px] sm:text-6xl lg:text-[68px] font-extrabold uppercase leading-[.92] text-balance">{h1}</h1>
              {meta && <p className="mt-3 text-sm text-blue-200/80">{meta}</p>}
              <p className="mt-5 text-lg leading-relaxed text-blue-50/90 max-w-xl">{lead}</p>

              <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
                <Link
                  href={cta?.href ?? "/signup"}
                  className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-pj-blue-600 px-8 text-lg font-semibold text-white shadow-[0_12px_28px_-12px_rgba(37,99,235,.9)] hover:bg-pj-blue-500"
                >
                  {cta?.label ?? (forWorkers ? "Earn money as a worker" : "Post your job for free")}
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </Link>
                <Link href="/#how-it-works" className="inline-flex min-h-14 items-center justify-center rounded-full bg-white/10 px-7 font-semibold text-white ring-1 ring-white/25 hover:bg-white/20">
                  How it works
                </Link>
              </div>
              {cta?.note && <p className="mt-4 text-sm text-blue-200/80">{cta.note}</p>}
            </div>

            <div className="relative min-h-[260px] lg:min-h-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src(photo, 1100, 1100)} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A55]/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0B1A55] lg:via-[#0B1A55]/10 lg:to-transparent" />
              <div className="absolute right-4 bottom-4 sm:right-6 sm:bottom-6 flex flex-col items-end gap-2">
                <span className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-pj-slate-900 shadow-xl">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {forWorkers ? "Free to send offers" : "Free to post"}
                </span>
                <span className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-pj-slate-900 shadow-xl">
                  <span className="h-2 w-2 rounded-full bg-pj-blue-600" />
                  Paid in cash when it&apos;s done
                </span>
              </div>
            </div>
          </header>
        </div>

        {/* ── Article ── */}
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-14 pb-16">
          {sections?.map((s, n) => (
            <section key={s.h2} className={n ? "mt-14" : ""}>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase leading-[.95] text-pj-slate-900">{s.h2}</h2>
              {s.body.map((p, i) => (
                <p key={i} className="mt-4 text-lg leading-relaxed">{p}</p>
              ))}
              {s.list && (
                <ul className="mt-5 grid gap-3">
                  {s.list.map((li) => (
                    <li key={li} className="flex gap-3 rounded-2xl bg-pj-slate-50 px-4 py-3.5 text-lg leading-relaxed ring-1 ring-pj-slate-100">
                      <Tick />
                      <span>{li}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {children}

          {faqs && faqs.length > 0 && (
            <section className="mt-16">
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase leading-[.95] text-pj-slate-900">Frequently asked questions</h2>
              <div className="mt-6 space-y-3">
                {faqs.map((x, i) => (
                  <details key={x.q} open={i === 0} className="group rounded-2xl bg-pj-slate-50 ring-1 ring-pj-slate-100 open:bg-white open:shadow-[0_10px_30px_-18px_rgba(15,23,42,.35)]">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-lg font-semibold text-pj-slate-900 [&::-webkit-details-marker]:hidden">
                      {x.q}
                      <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-pj-blue-50 text-pj-blue-600 transition group-open:rotate-45" aria-hidden="true">+</span>
                    </summary>
                    <p className="px-5 pb-5 text-lg leading-relaxed text-pj-slate-600">{x.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {related && related.length > 0 && (
            <nav aria-label="Related pages" className="mt-14">
              <h2 className="font-display text-3xl font-extrabold uppercase text-pj-slate-900">Related</h2>
              <ul className="mt-4 flex flex-wrap gap-2.5">
                {related.map((r) => (
                  <li key={r.href}>
                    <Link href={r.href} className="inline-flex items-center gap-2 rounded-full bg-pj-blue-50 px-4 py-2.5 font-semibold text-pj-blue-700 ring-1 ring-pj-blue-100 hover:bg-pj-blue-100">
                      {r.label} <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>

        {/* ── App panel ── */}
        <div className="px-3 sm:px-6 lg:px-8 pb-6">
          <section className="relative max-w-[1240px] mx-auto overflow-hidden rounded-[28px] bg-pj-blue-600 text-white grid md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="px-6 py-10 sm:px-10 lg:px-14 lg:py-14">
              <h2 className="font-display text-5xl sm:text-6xl font-extrabold uppercase leading-[.92]">Get the PocketJobs app</h2>
              <p className="mt-4 text-lg text-blue-100 max-w-md">Post jobs, get offers and chat with workers from your phone. Free on Android and iPhone.</p>
              <div className="mt-6">
                <StoreBadges />
              </div>
            </div>
            <div className="relative min-h-[220px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src("womanPhone", 900, 800)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            </div>
          </section>
        </div>
      </main>
      <ServicesBand />
      <Footer />
    </>
  );
}
