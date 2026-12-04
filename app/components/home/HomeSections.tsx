"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import HowItWorksFilms from "../HowItWorksFilms";
import { ArcCarousel, CardZoom3D, FocusFrameSlider, PinnedHeading } from "../scroll/effects";
import { SERVICES } from "../../lib/places";
import { src, type PhotoKey } from "../../lib/photos";
import { roundDown } from "../../lib/roundDown";
import type { HomeStats } from "../../lib/homeStats";

export type GuideCard = { slug: string; h1: string; readMinutes: number };

const Arrow = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Tick = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`h-6 w-6 flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" strokeWidth="2" /><path d="m7.5 12.5 3 3 6-6.5" /></svg>
);

const Display = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <h2 className={`font-display font-extrabold uppercase leading-[.92] text-5xl sm:text-6xl lg:text-7xl ${className}`}>{children}</h2>
);

/* ── How it works: pinned heading, three photo steps, then the films ── */
const STEPS: { n: string; title: string; body: string; img: PhotoKey }[] = [
  { n: "01", title: "Post your job for free", body: "Describe what you need done, where and when. It only takes a minute.", img: "womanPhone" },
  { n: "02", title: "Review offers", body: "Get offers from workers near you. Compare their reviews, profiles and price, and chat before you choose.", img: "manPhone" },
  { n: "03", title: "Get it done", body: "Choose the right person and get it done. Pay them in cash when the job is finished, then leave a review.", img: "mopping" },
];

export function HowItWorks() {
  return (
    <PinnedHeading
      id="how-it-works"
      eyebrow="How it works"
      title="How does PocketJobs work?"
      intro={<p>Post your job for free, get offers from workers near you, and choose the right person for the job.</p>}
    >
      <ol className="space-y-8">
        {STEPS.map((s) => (
          <li key={s.n} className="group overflow-hidden rounded-[28px] bg-pj-slate-50 ring-1 ring-pj-slate-100 sm:grid sm:grid-cols-[1.1fr_1fr]">
            <div className="aspect-[4/3] sm:aspect-auto overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src(s.img, 900, 700)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
            </div>
            <div className="p-7 sm:p-9 flex flex-col justify-center">
              <span className="font-display text-6xl font-extrabold text-pj-blue-200">{s.n}</span>
              <h3 className="mt-2 text-2xl font-bold text-pj-slate-900">{s.title}</h3>
              <p className="mt-3 text-pj-slate-600 leading-relaxed">{s.body}</p>
            </div>
          </li>
        ))}
        <li className="rounded-[28px] bg-white ring-1 ring-pj-slate-100 p-4 sm:p-6">
          <HowItWorksFilms />
        </li>
      </ol>
    </PinnedHeading>
  );
}

/* ── 3D zoom photo ── */
export function RealPeople() {
  return (
    <CardZoom3D img={src("hardHats", 2000)} alt="Two women in hard hats and work overalls, smiling">
      <Display className="text-white text-[52px] sm:text-7xl lg:text-8xl">Get more done</Display>
      <p className="mx-auto mt-4 max-w-xl text-lg sm:text-xl text-white/90">Post any job. Choose the best person. Get it done.</p>
      <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
        <Link href="/signup" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-white px-8 text-lg font-semibold text-pj-blue-700 hover:bg-pj-blue-50">Post your job for free <Arrow /></Link>
        <Link href="/jobs-in-zimbabwe" className="inline-flex min-h-14 items-center justify-center rounded-full px-8 text-lg font-semibold text-white ring-2 ring-white/60 hover:bg-white/10">Earn money as a worker</Link>
      </div>
    </CardZoom3D>
  );
}

/* ── Trust and safety ── */
const TRUST = [
  { title: "Verified IDs", body: "Workers can verify their ID with an official ID check. Look for the blue shield on their profile." },
  { title: "Trusted ratings and reviews", body: "Pick the right person for the job based on reviews from clients who actually hired them." },
  { title: "Private chat", body: "Chat inside PocketJobs. Phone numbers and emails are hidden in chat and on shared job links." },
  { title: "Pay when it's done", body: "Nothing to pay upfront. Pay your worker in cash once the job is finished." },
];

export function TrustSafety({ stats }: { stats: HomeStats | null }) {
  return (
    <section id="trust" className="bg-white py-20 lg:py-28 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">
        <div className="relative mx-auto w-full max-w-[520px]">
          {/* scribble outline */}
          <svg viewBox="0 0 500 560" className="absolute -inset-6 h-[calc(100%+48px)] w-[calc(100%+48px)] text-pj-blue-500" fill="none" aria-hidden="true">
            <path d="M250 22C120 18 40 110 34 250s60 268 214 284 228-90 222-262S380 26 250 22Z" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="1400" />
            <path d="M262 40C140 30 58 120 56 252s70 250 200 260 210-96 204-246S380 48 262 40Z" stroke="currentColor" strokeOpacity=".35" strokeWidth="3" />
          </svg>
          <div className="relative overflow-hidden rounded-[46%_54%_48%_52%/52%_46%_54%_48%] aspect-[5/6] bg-pj-blue-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src("armsCrossed", 1000, 1200)} alt="A tradesman in blue work overalls, arms crossed, smiling" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
          <div className="absolute -left-2 sm:-left-8 top-[14%] flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-xl ring-1 ring-black/5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-pj-blue-600 text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>
            </span>
            <span className="text-sm font-bold text-pj-slate-900">ID checked</span>
          </div>
          <div className="absolute -right-2 sm:-right-6 top-[46%] flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-xl ring-1 ring-black/5">
            <Tick className="text-emerald-600" />
            <span className="text-sm font-bold text-pj-slate-900">Job completed</span>
          </div>
          <div className="absolute left-[8%] bottom-[4%] flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-xl ring-1 ring-black/5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></svg>
            </span>
            <span className="text-sm font-bold text-pj-slate-900">Paid in cash</span>
          </div>
          {stats && stats.reviews > 0 && (
            <div className="absolute right-[6%] -top-2 rounded-2xl bg-pj-slate-900 px-4 py-3 text-white shadow-xl">
              <p className="font-display text-3xl font-bold leading-none">{roundDown(stats.reviews)}</p>
              <p className="text-xs font-semibold text-white/80">real reviews</p>
            </div>
          )}
        </div>

        <div>
          <Display className="text-pj-slate-900">Trust and safety features <span className="text-pj-blue-600">for your protection</span></Display>
          <ul className="mt-10 space-y-7">
            {TRUST.map((t) => (
              <li key={t.title} className="flex gap-4">
                <Tick className="mt-0.5 text-pj-blue-600" />
                <div>
                  <h3 className="text-xl font-bold text-pj-slate-900">{t.title}</h3>
                  <p className="mt-1.5 text-pj-slate-600 leading-relaxed">{t.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/blog/stay-safe-hiring-someone-online" className="mt-9 inline-flex items-center gap-2 font-semibold text-pj-blue-700 hover:underline underline-offset-4">
            How to stay safe hiring online <Arrow />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── Be your own boss ── */
const BOSS = [
  "Free access to jobs near you",
  "No PocketJobs fee on your first 3 jobs",
  "Earn extra income on a flexible schedule",
  "Grow your business and client base",
];

export function BeYourOwnBoss({ alertTitle }: { alertTitle: string }) {
  return (
    <section id="earn" className="bg-white px-3 sm:px-6 lg:px-8 pb-20 lg:pb-28">
      <div className="relative max-w-[1240px] mx-auto overflow-hidden rounded-[32px] bg-pj-blue-600 px-6 py-14 sm:px-12 lg:px-16 lg:py-20 grid lg:grid-cols-2 gap-12 items-center">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" aria-hidden="true" />
        <div className="relative text-white">
          <Display className="text-[56px] sm:text-7xl lg:text-8xl">Be your own boss</Display>
          <p className="mt-5 text-lg sm:text-xl text-blue-100 max-w-md">Whether you're a plumber, cleaner or handyman, find jobs that suit your skills and schedule.</p>
          <ul className="mt-8 space-y-4">
            {BOSS.map((b) => (
              <li key={b} className="flex items-center gap-3 text-lg font-semibold"><Tick className="text-white" />{b}</li>
            ))}
          </ul>
          <Link href="/jobs-in-zimbabwe" className="mt-10 inline-flex min-h-14 items-center gap-3 rounded-full bg-white px-8 text-lg font-semibold text-pj-blue-700 hover:bg-pj-blue-50">
            Earn money as a worker <Arrow />
          </Link>
        </div>

        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="overflow-hidden rounded-[28px] aspect-[4/5] ring-8 ring-white/15">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src("hardHatInHand", 900, 1120)} alt="A young tradesman holding a yellow hard hat" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
          <div className="absolute -left-4 sm:-left-12 top-[10%] w-[230px] rounded-2xl bg-white p-4 shadow-2xl">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-pj-blue-600">
              <span className="h-2 w-2 rounded-full bg-pj-blue-600 animate-pulse" />New job alert!
            </p>
            <p className="mt-1.5 text-[15px] font-bold leading-snug text-pj-slate-900 line-clamp-2">{alertTitle}</p>
          </div>
          <div className="absolute -right-3 sm:-right-10 top-[48%] rounded-2xl bg-white px-4 py-3 shadow-2xl">
            <p className="text-xs font-semibold text-pj-slate-500">Offer sent</p>
            <p className="font-display text-2xl font-bold text-emerald-600">Free</p>
          </div>
          <div className="absolute left-[6%] -bottom-5 rounded-2xl bg-pj-slate-900 px-5 py-3 text-white shadow-2xl">
            <p className="text-xs font-semibold text-white/70">Fee-free jobs to start</p>
            <p className="font-display text-3xl font-bold">3</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Trades through the focus frame ── */
const TRADES: { img: PhotoKey; label: string; key: string }[] = [
  { img: "pipes", label: "Plumbers", key: "plumbers" },
  { img: "electrician", label: "Electricians", key: "electricians" },
  { img: "gardener", label: "Gardeners", key: "gardeners" },
  { img: "cleaningGloves", label: "Cleaners", key: "cleaners" },
  { img: "carpenter", label: "Carpenters", key: "carpenters" },
  { img: "roofers", label: "Roofers", key: "roofers" },
  { img: "movers", label: "Movers", key: "movers" },
  { img: "bikeMechanic", label: "Mechanics", key: "mechanics" },
  { img: "signPainter", label: "Painters", key: "painters" },
  { img: "barber", label: "Barbers", key: "hairdressers" },
];

export function TradesInFocus() {
  return (
    <FocusFrameSlider
      items={TRADES.map((t) => ({ img: src(t.img, 720, 900), label: t.label, href: `/services/${t.key}` }))}
      heading={
        <>
          <Display className="text-white">Find help for <span className="text-[#60A5FA]">any job</span></Display>
          <p className="mt-3 text-lg text-white/75">Browse workers by category. Tap one to see who is near you.</p>
        </>
      }
    />
  );
}

/* ── Guides on the arc ── */
const GUIDE_IMG: Record<string, PhotoKey> = {
  "how-to-find-a-reliable-plumber-in-harare": "uniform",
  "side-hustles-in-zimbabwe": "bikeMechanic",
  "hiring-a-house-cleaner-checklist": "mopping",
  "stay-safe-hiring-someone-online": "womanPhone",
  "get-more-jobs-as-a-provider": "manPhonePoint",
};
const FALLBACK: PhotoKey[] = ["sweeping", "woodwork", "gardenerKneeling", "electricianSeated", "smilingWoman"];

export function Guides({ guides }: { guides: GuideCard[] }) {
  if (!guides.length) return null;
  return (
    <ArcCarousel
      heading={
        <>
          <Display className="text-pj-slate-900">Articles, stories <span className="text-pj-blue-600">and more</span></Display>
          <Link href="/blog" className="mt-4 inline-flex items-center gap-2 font-semibold text-pj-blue-700 hover:underline underline-offset-4">See all articles <Arrow /></Link>
        </>
      }
      items={guides.map((g, i) => ({
        href: `/blog/${g.slug}`,
        img: src(GUIDE_IMG[g.slug] ?? FALLBACK[i % FALLBACK.length], 700, 525),
        kicker: "Guide",
        title: g.h1,
        meta: `${g.readMinutes} minute read`,
      }))}
    />
  );
}

/* ── A–Z of services ── */
export function TopCategories() {
  const list = [...SERVICES].sort((a, b) => a.plural.localeCompare(b.plural));
  return (
    <section id="categories" className="bg-white py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-6">
          <Display className="text-pj-slate-900">Top categories</Display>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/login-crew/c-1.webp" alt="" className="hidden sm:block h-28 w-auto -mb-2" />
        </div>
        <ul className="mt-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-3 border-t border-pj-slate-200 pt-8">
          {list.map((s) => (
            <li key={s.key}>
              <Link href={`/services/${s.key}`} className="group flex items-center justify-between gap-2 py-1.5 text-[17px] font-medium text-pj-slate-700 hover:text-pj-blue-700">
                <span>{s.plural.charAt(0).toUpperCase() + s.plural.slice(1)}</span>
                <span className="text-pj-blue-500 opacity-0 transition group-hover:opacity-100">→</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/services" className="mt-8 inline-flex items-center gap-2 font-semibold text-pj-blue-700 hover:underline underline-offset-4">See all categories <Arrow /></Link>
      </div>
    </section>
  );
}
