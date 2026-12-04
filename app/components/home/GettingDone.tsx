"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SERVICES } from "../../lib/places";
import type { HomeJob } from "../../lib/homeJobs";
import "../scroll/scroll.css";

const GROUPS: { label: string; keys: string[] }[] = [
  { label: "Around the home", keys: ["cleaners", "gardeners", "laundry", "pest-control", "babysitters"] },
  { label: "Repairs & fixing", keys: ["plumbers", "electricians", "handymen", "appliance-repair", "solar-installers", "borehole-pump-repair"] },
  { label: "Building & painting", keys: ["builders", "painters", "carpenters", "tilers", "roofers", "welders"] },
  { label: "Moving & driving", keys: ["movers", "delivery-drivers", "mechanics", "car-wash"] },
  { label: "Beauty, events & more", keys: ["hairdressers", "beauty", "caterers", "photographers", "tutors", "security-guards"] },
];

type Card = { title: string; category: string; area: string | null; chip: string; chipTone: "done" | "open" | "example"; price: string | null; key: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function cardsFor(group: (typeof GROUPS)[number], jobs: HomeJob[]): Card[] {
  const services = SERVICES.filter((s) => group.keys.includes(s.key));
  const slugs = new Set(services.flatMap((s) => s.slugs));
  const real: Card[] = jobs
    .filter((j) => j.slug && slugs.has(j.slug))
    .map((j, i) => ({
      key: `j${i}`,
      title: j.title,
      category: j.category ?? "Job",
      area: j.area,
      price: j.budget,
      chip: j.status === "completed" ? "Done" : j.status === "assigned" ? "Hired" : j.offers > 0 ? `${j.offers} offer${j.offers === 1 ? "" : "s"}` : "Open",
      chipTone: j.status === "completed" || j.status === "assigned" ? "done" : "open",
    }));
  if (real.length >= 8) return real;
  // Not enough real posts in this group yet: fill with the common jobs people post, clearly
  // labelled as examples (no price, no status).
  const examples: Card[] = services.flatMap((s) =>
    s.tasks.map((t, i) => ({ key: `${s.key}${i}`, title: t, category: cap(s.plural), area: null, price: null, chip: "Popular", chipTone: "example" as const }))
  );
  return [...real, ...examples];
}

const TONE = {
  done: "bg-emerald-50 text-emerald-700",
  open: "bg-pj-blue-50 text-pj-blue-700",
  example: "bg-amber-50 text-amber-800",
};

function JobCard({ c }: { c: Card }) {
  return (
    <div className="mx-2.5 w-[290px] sm:w-[330px] shrink-0 rounded-2xl bg-white p-5 shadow-[0_10px_30px_-18px_rgba(15,23,42,.35)] ring-1 ring-pj-slate-100">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-pj-blue-500 to-pj-blue-700 font-display text-xl font-bold text-white">
          {c.category.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-pj-slate-500">{c.category}</p>
          <p className="truncate text-sm text-pj-slate-400">{c.area ?? "Zimbabwe"}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${TONE[c.chipTone]}`}>{c.chip}</span>
      </div>
      <p className="mt-4 line-clamp-2 min-h-[3.25rem] text-[17px] font-bold leading-snug text-pj-slate-900">{c.title}</p>
      <div className="mt-3 flex items-center justify-between border-t border-pj-slate-100 pt-3 text-sm">
        <span className="text-pj-slate-500">{c.chipTone === "example" ? "Get offers for this" : "Posted on PocketJobs"}</span>
        {c.price && <span className="font-display text-2xl font-bold text-pj-slate-900">{c.price}</span>}
      </div>
    </div>
  );
}

/** "See what others are getting done": tabs of job types and two rows of real job cards drifting past. */
export default function GettingDone({ jobs }: { jobs: HomeJob[] }) {
  const [tab, setTab] = useState(0);
  const cards = useMemo(() => cardsFor(GROUPS[tab], jobs), [tab, jobs]);
  const half = Math.ceil(cards.length / 2);
  const rows = [cards.slice(0, half), cards.slice(half).length ? cards.slice(half) : cards.slice(0, half)];

  return (
    <section id="getting-done" aria-labelledby="getting-done-title" className="bg-pj-slate-50 py-20 lg:py-24 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 id="getting-done-title" className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold uppercase leading-[.95] text-pj-slate-900">
          See what others are <span className="text-pj-blue-600">getting done</span>
        </h2>
        <div role="tablist" aria-label="Kinds of job" className="mt-8 flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:justify-center [scrollbar-width:none]">
          {GROUPS.map((g, i) => (
            <button
              key={g.label}
              role="tab"
              aria-selected={tab === i}
              onClick={() => setTab(i)}
              className={`shrink-0 rounded-full px-5 py-2.5 text-[15px] font-semibold transition ${
                tab === i ? "bg-pj-slate-900 text-white" : "bg-white text-pj-slate-700 ring-1 ring-pj-slate-200 hover:ring-pj-slate-400"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div key={tab} className="mt-10 space-y-5" role="tabpanel" aria-label={GROUPS[tab].label}>
        {rows.map((row, r) => (
          <div key={r} className={`pjs-drift ${r ? "rev" : ""}`} style={{ ["--t" as string]: `${Math.max(40, row.length * 7)}s` }}>
            {[...row, ...row].map((c, i) => (
              <JobCard key={`${c.key}-${i}`} c={c} />
            ))}
          </div>
        ))}
      </div>

      <div className="mt-12 text-center">
        <Link
          href="/signup"
          className="inline-flex min-h-14 items-center gap-3 rounded-full bg-pj-blue-600 px-8 text-lg font-semibold text-white shadow-[0_12px_28px_-12px_rgba(37,99,235,.9)] transition hover:bg-pj-blue-700"
        >
          Post your job for free
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </Link>
      </div>
    </section>
  );
}
