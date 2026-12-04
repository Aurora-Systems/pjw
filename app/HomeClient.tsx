"use client";

import { useEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Button from "./components/Button";
import StoreBadges from "./components/StoreBadges";
import HeroIntro from "./components/hero/HeroIntro";
import GetDonePanel from "./components/hero/GetDonePanel";
import type { HomeStats } from "./lib/homeStats";

import GettingDone from "./components/home/GettingDone";
import { BeYourOwnBoss, Guides, HowItWorks, RealPeople, TopCategories, TradesInFocus, TrustSafety, type GuideCard } from "./components/home/HomeSections";
import ServicesBand from "./components/scroll/ServicesBand";
import type { HomeJob } from "./lib/homeJobs";

/* ─── Scroll animation observer ─── */
function useScrollAnimation() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );
    const elements = ref.current?.querySelectorAll(".animate-on-scroll");
    elements?.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return ref;
}


/* ─── Testimonials (real 5-star reviews) ─── */
type Testimonial = {
  comment: string;
  rating: number;
  reviewer_first_name: string | null;
  provider_name: string | null;
  primary_category: string | null;
};

function Testimonials() {
  const [items, setItems] = useState<Testimonial[]>([]);
  useEffect(() => {
    fetch("/api/testimonials")
      .then((r) => (r.ok ? r.json() : { testimonials: [] }))
      // only reviews with something to say ("nnh" is not a testimonial)
      .then((d) => setItems((d.testimonials || []).filter((t: Testimonial) => (t.comment || "").trim().split(/s+/).length >= 3)))
      .catch(() => setItems([]));
  }, []);

  // Honest fallback: render nothing until there are real reviews to show.
  if (items.length === 0) return null;

  return (
    <section id="testimonials" className="py-20 lg:py-28 bg-pj-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="inline-block px-4 py-1.5 rounded-full bg-pj-blue-50 text-pj-blue-600 text-sm font-semibold mb-4">
            Reviews
          </span>
          <h2 className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold uppercase leading-[.95] text-pj-slate-900 text-balance">
            What people are saying
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((t, i) => (
            <div key={i} className="bg-white rounded-2xl p-6 shadow-sm border border-pj-slate-100 flex flex-col">
              <div className="text-amber-400 mb-3">{"★".repeat(t.rating)}</div>
              <p className="text-pj-slate-600 leading-relaxed flex-1">&ldquo;{t.comment}&rdquo;</p>
              <div className="mt-5 pt-4 border-t border-pj-slate-100">
                <div className="font-semibold text-pj-slate-900">{t.reviewer_first_name || "A customer"}</div>
                <div className="text-sm text-pj-slate-500">
                  {t.provider_name ? `Hired ${t.provider_name}` : "Verified booking"}
                  {t.primary_category ? ` · ${t.primary_category}` : ""}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
/* ─── Page Component ─── */
export default function Home({
  stats = null,
  jobs = [],
  guides = [],
}: {
  stats?: HomeStats | null;
  jobs?: HomeJob[];
  guides?: GuideCard[];
}) {
  const pageRef = useScrollAnimation();
  const alert = jobs.find((j) => j.status === "open")?.title ?? "Fix a leaking geyser";


  return (
    <div ref={pageRef} className="flex flex-col min-h-full">
      <Navbar />

      {/* ══════════════════════════════════════════
          HERO — first-visit intro (logo, photo reveal, card), then the card stays as the hero
          ══════════════════════════════════════════ */}
      <HeroIntro>
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-pj-blue-50 border border-pj-blue-100 mb-5">
          <span className="w-2 h-2 rounded-full bg-pj-blue-500 animate-pulse-soft" />
          <span className="text-sm font-medium text-pj-blue-700">Built in Zimbabwe for Africa&apos;s workforce</span>
        </div>
        <h1 className="text-[34px] sm:text-5xl font-extrabold text-pj-slate-900 tracking-tight leading-[1.08] mb-4 text-balance">
          Hire trusted help in Zimbabwe. <span className="text-pj-blue-600">Right in your pocket.</span>
        </h1>
        <p className="text-base sm:text-lg text-pj-slate-500 max-w-xl mx-auto mb-7 leading-relaxed text-balance">
          Cleaners, plumbers, gardeners and handymen near you, with reviews and ID checks. Post a job for free,
          compare offers, and pay in cash when the work is done.
        </p>
        {/* Search: plain GET form so it works without JS and lands on /browse */}
        <form action="/browse" method="GET">
          <div className="flex flex-col sm:flex-row gap-2 p-2 bg-pj-slate-100 rounded-[22px]">
            <div className="flex-1 relative">
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-pj-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
              <input
                type="text"
                name="q"
                placeholder='Try "Plumber" or "Cleaner"'
                className="w-full pl-12 pr-4 py-3.5 text-base text-pj-slate-900 placeholder:text-pj-slate-400 bg-transparent border-0 focus:outline-none focus:ring-0"
                id="hero-search-input"
                aria-label="Search for a service"
              />
            </div>
            <Button type="submit" variant="primary" size="lg" className="sm:w-auto whitespace-nowrap rounded-full" id="hero-search-btn">
              Find help
            </Button>
          </div>
        </form>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="text-pj-slate-400">Popular:</span>
          {["Cleaning", "Plumbing", "Electrical", "Moving", "Gardening"].map((tag) => (
            <a
              key={tag}
              href={`/browse?q=${encodeURIComponent(tag)}`}
              className="px-3 py-1 rounded-full border border-pj-slate-200 text-pj-slate-600 hover:border-pj-blue-300 hover:text-pj-blue-600 hover:bg-pj-blue-50 transition-all duration-200"
            >
              {tag}
            </a>
          ))}
        </div>
      </HeroIntro>

      <GetDonePanel stats={stats} />

      <GettingDone jobs={jobs} />
      <ServicesBand />
      <HowItWorks />
      <RealPeople />
      <TrustSafety stats={stats} />
      <BeYourOwnBoss alertTitle={alert} />
      <TradesInFocus />
      <Testimonials />
      <Guides guides={guides} />
      <TopCategories />

      {/* ══════════════════════════════════════════
          GET THE APP
          ══════════════════════════════════════════ */}
      <section id="get-the-app" className="relative py-20 lg:py-28 bg-pj-slate-900 overflow-hidden scroll-mt-20">
        {/* Soft blue glow behind the phone */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute -top-32 right-[-10%] w-[520px] h-[520px] rounded-full bg-pj-blue-600/25 blur-3xl" />
          <div className="absolute bottom-[-30%] left-[-10%] w-[420px] h-[420px] rounded-full bg-pj-sky-500/10 blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-14 lg:gap-16 items-center">
            {/* Left: the pitch and the store buttons */}
            <div className="animate-on-scroll text-center lg:text-left">
              <span className="inline-block text-sm font-semibold text-pj-blue-400 uppercase tracking-wider mb-3">
                Get the app
              </span>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-5 text-balance">
                PocketJobs, right in your pocket
              </h2>
              <p className="text-lg text-pj-slate-400 max-w-xl mx-auto lg:mx-0 mb-8">
                Post a job in a minute, get offers from verified pros nearby, and follow the work
                from start to finish. Free on iPhone and Android.
              </p>

              <ul className="space-y-3 mb-10 max-w-md mx-auto lg:mx-0 text-left">
                {[
                  "Instant alerts when a new job or offer comes in",
                  "Chat and share photos without giving out your number",
                  "Track your provider on the way to the job",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3 text-pj-slate-300">
                    <svg className="w-5 h-5 mt-0.5 shrink-0 text-pj-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-col items-center lg:items-start gap-7">
                <StoreBadges size="lg" className="justify-center lg:justify-start" />
                {/* A desktop can't install the app, so offer a phone hand-off instead. */}
                <div className="hidden lg:flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/download-qr.svg"
                    alt="QR code linking to the PocketJobs app"
                    width={88}
                    height={88}
                    className="w-[88px] h-[88px] shrink-0 rounded-lg bg-white p-1.5"
                  />
                  <p className="text-sm text-pj-slate-400 leading-snug w-48">
                    On a computer? Scan this with your phone camera to download.
                  </p>
                </div>
              </div>
            </div>

            {/* Right: an illustrative phone, drawn in code */}
            <div className="animate-on-scroll flex justify-center lg:justify-end" aria-hidden="true">
              <div className="relative">
                {/* The alert that brought the provider to this job. It floats over the bottom of
                    the phone so it never hides the title or the budget. */}
                <div className="absolute -left-10 sm:-left-20 bottom-5 z-10 w-64 rounded-2xl bg-white/95 backdrop-blur shadow-2xl px-4 py-3 animate-float">
                  <div className="flex items-center gap-2 text-[11px] text-pj-slate-500">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/pocket_jobs_logo.png" alt="" className="w-4 h-4 rounded" />
                    <span className="font-semibold text-pj-slate-700">PocketJobs</span>
                    <span className="ml-auto">now</span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-pj-slate-900">New job near you</div>
                  <div className="text-sm text-pj-slate-500">Paint two bedrooms · $120</div>
                </div>

                <div className="relative w-[270px] h-[550px] rounded-[46px] bg-black p-3 shadow-[0_40px_80px_-20px_rgba(37,99,235,0.45)] ring-1 ring-white/10">
                  <div className="relative h-full w-full rounded-[36px] bg-white overflow-hidden">
                    <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-24 h-7 rounded-full bg-black" />
                    <div className="px-5 pt-14">
                      <div className="text-[13px] font-semibold text-pj-slate-900 text-center mb-5">Job details</div>
                      <div className="text-[30px] leading-[1.05] font-extrabold tracking-tight text-pj-slate-900">
                        Paint two bedrooms
                      </div>
                      <p className="mt-2.5 text-[13px] leading-relaxed text-pj-slate-500">
                        Walls only, paint supplied. Furniture will be moved out.
                      </p>
                      <div className="mt-5 space-y-3.5">
                        {[
                          ["Location", "Avondale, Harare"],
                          ["When", "This Saturday"],
                        ].map(([label, value]) => (
                          <div key={label}>
                            <div className="text-[9px] font-bold uppercase tracking-[0.08em] text-pj-slate-400">{label}</div>
                            <div className="text-[13px] text-pj-slate-900">{value}</div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-5 rounded-2xl bg-pj-slate-100 py-4 text-center">
                        <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-pj-slate-500">Job budget</div>
                        <div className="text-[34px] font-extrabold tracking-tight text-pj-slate-900 leading-tight">$120</div>
                      </div>
                    </div>
                    <div className="absolute bottom-0 inset-x-0 p-4 bg-white">
                      <div className="h-11 rounded-full bg-pj-blue-600 text-white text-[13px] font-semibold flex items-center justify-center">
                        Make an offer
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
