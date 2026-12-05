"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { api } from "../../lib/api";
import { Card, Stat, PageHeader, Badge, Loading, Empty, Avatar } from "../../components/ui";
import Button from "../../components/Button";
import Icon from "../../components/Icon";
import AdminOverview from "../../components/admin/AdminOverview";
import { PockyFace } from "../../components/Pocky";
import { SkyHeader, SearchGlyph, TRADE_PHOTOS, TradeThumb, tradePhoto } from "../../components/Sky";
import { agoShort, budgetLabel, money, prettyCategory } from "../../lib/postJob";
import type {
  Booking,
  Category,
  Provider,
  ProviderDashboard,
  OpenJob,
  CorporateDashboard,
} from "../../lib/types";

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === "provider") return <ProviderHome />;
  if (user.role === "corporate") return <CorporateHome name={user.full_name} />;
  if (user.role === "admin") return <AdminOverview />;
  return <CustomerHome name={user.full_name} city={user.city} avatar={user.avatar_url} />;
}

/* ---------------- Customer ---------------- */
type Activity = Awaited<ReturnType<typeof api.activity>>;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** Words people type, mapped to the trade they mean, so "leaking geyser" finds Plumbing. */
const WORDS: [RegExp, string][] = [
  [/plumb|tap|leak|geyser|drain|toilet|pipe|sink|shower|borehole|tank|burst/i, "plumbing"],
  [/electric|light|socket|plug|wiring|power|zesa|breaker|fuse|solar|inverter|switch/i, "electrical"],
  [/clean|maid|domestic|laundry|iron|window|carpet/i, "cleaning"],
  [/garden|grass|lawn|mow|hedge|weed|yard|tree/i, "gardening"],
  [/mov|truck|lorry|furniture|fridge|relocat|boxes/i, "moving"],
  [/hair|barber|braid|fade|shave|salon|nails|makeup/i, "hair-styling"],
  [/fix|repair|door|hinge|shelf|assemble|drill|mount|handyman|lock/i, "handyman"],
  [/deliver|parcel|courier|errand|pick up|drop off/i, "driving"],
  [/paint/i, "painting"],
];

const LIVE_WORD: Record<string, string> = {
  pending: "is confirming",
  confirmed: "is booked",
  on_the_way: "is on the way",
  arrived: "has arrived",
  in_progress: "is working on it",
};
const STEP: Record<string, number> = { pending: 0, confirmed: 1, on_the_way: 2, arrived: 3, in_progress: 3 };

/**
 * Client home, from the app redesign: blue sky header with your area and the SOS button, one
 * question with a search that finds trades and workers as you type, Pocky the helper, round trade
 * photos, the job happening today, then live activity and top workers.
 */
function CustomerHome({ name, city, avatar }: { name: string; city?: string | null; avatar?: string | null }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.activity().then(setActivity).catch(() => setActivity(null));
    api.categories().then((c) => setCats(c.categories)).catch(() => setCats([]));
    Promise.all([
      api.bookings().catch(() => ({ bookings: [] as Booking[] })),
      api.providers({ sort: "rating" }).catch(() => ({ providers: [] as Provider[] })),
    ]).then(([b, p]) => {
      setBookings(b.bookings);
      setProviders(p.providers.slice(0, 20));
      setLoading(false);
    });
  }, []);

  const startPost = (category?: string | null, text = q) => {
    const p = new URLSearchParams();
    if (category) p.set("category", category);
    if (category === null) p.set("pick", "1");
    if (text.trim()) p.set("q", text.trim());
    router.push(`/post-job${p.toString() ? `?${p}` : ""}`);
  };

  // Live search over every trade on PocketJobs and the workers loaded above.
  const query = q.trim().toLowerCase();
  const matchedSlugs = query ? WORDS.filter(([re]) => re.test(query)).map(([, s]) => s) : [];
  const tradeHits = query
    ? cats
        .filter((c) => matchedSlugs.includes(c.slug) || c.name.toLowerCase().includes(query) || c.slug.includes(query.replace(/\s+/g, "-")))
        .slice(0, 4)
    : [];
  const hitSlugs = new Set([...matchedSlugs, ...tradeHits.map((t) => t.slug)]);
  const workerHits = query
    ? providers
        .filter(
          (p) =>
            p.full_name.toLowerCase().includes(query) ||
            (p.headline ?? "").toLowerCase().includes(query) ||
            (p.primary_category != null && hitSlugs.has(p.primary_category))
        )
        .slice(0, 3)
    : [];
  const bestTrade = tradeHits[0]?.slug ?? matchedSlugs[0];

  const active = bookings.filter((b) => b.status !== "completed" && b.status !== "cancelled");
  const today = active[0];
  const first = name.split(" ")[0];
  const askPocky = () => window.dispatchEvent(new CustomEvent("pocky:open", { detail: q.trim() || undefined }));

  return (
    <>
      <SkyHeader
        name={name}
        avatar={avatar}
        city={city}
        locationLabel={today ? "Tap to track live" : "My location"}
        locationHref={today ? `/bookings/${today.id}` : undefined}
        live={!!today}
      >
        <div className="lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-10">
          <div>
            <p className="mt-5 text-sm text-white/90 lg:text-base">
              {greeting()}, {first}
            </p>
            <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">What do you need done today?</h1>

            <form
              className="mt-4 flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-[0_10px_24px_-16px_rgba(15,23,42,.45)] lg:mt-6 lg:p-2 lg:pl-5"
              onSubmit={(e) => {
                e.preventDefault();
                startPost(bestTrade);
              }}
            >
              <SearchGlyph className="h-5 w-5 flex-none text-pj-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search a job, trade or worker"
                aria-label="What do you need done?"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-pj-slate-900 outline-none placeholder:text-pj-slate-400 lg:text-lg"
              />
              <button type="submit" aria-label="Start posting this job" className="grid h-11 w-11 flex-none place-items-center rounded-full bg-pj-blue-600 text-white hover:bg-pj-blue-700 lg:h-12 lg:w-12">
                <Icon name="arrow" className="h-5 w-5" strokeWidth={2.2} />
              </button>
            </form>
          </div>

          <button
            type="button"
            onClick={askPocky}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-white px-3 py-2.5 text-left text-sm text-pj-slate-700 shadow-[0_10px_24px_-18px_rgba(15,23,42,.45)] transition lg:mt-0 lg:gap-4 lg:rounded-3xl lg:p-5 lg:text-base lg:hover:-translate-y-0.5"
          >
            <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-pj-blue-50 p-0.5 lg:h-24 lg:w-24 lg:p-1.5">
              <PockyFace pose="happy" />
            </span>
            <span>
              <span className="hidden text-lg font-extrabold text-pj-slate-900 lg:block">Ask Pocky</span>
              <span className="lg:hidden">Not sure who you need? </span>
              <strong className="text-pj-blue-600 lg:hidden">Ask Pocky, your helper</strong>
              <span className="hidden text-pj-slate-600 lg:block">Not sure who you need? Tell Pocky the problem and she&apos;ll find the right worker and a fair price.</span>
            </span>
          </button>
        </div>
      </SkyHeader>

      {/* Live search results */}
      {query && (
        <div className="mt-3 overflow-hidden rounded-3xl bg-white ring-1 ring-pj-slate-200" role="region" aria-label="Search results">
          {tradeHits.length > 0 && <p className="px-4 pb-1 pt-3 text-xs font-semibold text-pj-slate-500">Kinds of work</p>}
          {tradeHits.map((c) => (
            <button key={c.id} type="button" onClick={() => startPost(c.slug)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-pj-slate-50">
              <TradeThumb slug={c.slug} size={36} className="rounded-full" />
              <span className="font-medium text-pj-slate-900">{c.name}</span>
            </button>
          ))}
          {workerHits.length > 0 && <p className="px-4 pb-1 pt-3 text-xs font-semibold text-pj-slate-500">Workers</p>}
          {workerHits.map((p) => (
            <Link key={p.id} href={`/providers/${p.id}`} className="flex items-center gap-3 px-4 py-2 hover:bg-pj-slate-50">
              <Avatar name={p.full_name} src={p.avatar_url} size={36} />
              <div className="min-w-0">
                <div className="truncate font-medium text-pj-slate-900">{p.full_name}</div>
                <div className="truncate text-xs text-pj-slate-500">
                  {prettyCategory(p.primary_category)}
                  {p.rating ? ` · ★ ${p.rating}` : ""}
                  {p.didit_verified ? " · ID verified" : ""}
                </div>
              </div>
            </Link>
          ))}
          {tradeHits.length === 0 && workerHits.length === 0 && (
            <button type="button" onClick={askPocky} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-pj-slate-50">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-pj-blue-50 p-0.5">
                <PockyFace />
              </span>
              <span className="text-sm text-pj-slate-700">No exact match. Ask Pocky to find the right person.</span>
            </button>
          )}
          <button type="button" onClick={() => startPost(bestTrade)} className="flex w-full items-center gap-3 border-t border-pj-slate-100 px-4 py-3 text-left font-semibold text-pj-blue-600 hover:bg-pj-blue-50">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-pj-blue-50 text-lg">+</span>
            <span className="truncate">Post “{q.trim()}” as a job</span>
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          {/* Round trade photos */}
          <div className="grid grid-cols-4 gap-x-2 gap-y-4">
            {TRADE_PHOTOS.map((t) => (
              <button key={t.slug} type="button" onClick={() => startPost(t.slug, "")} className="pj-trade">
                <span className="pj-ring">
                  <Image src={`/trades/${t.slug}.jpg`} alt="" width={68} height={68} />
                </span>
                {t.label}
              </button>
            ))}
            <button type="button" onClick={() => startPost(null, "")} className="pj-trade">
              <span className="pj-ring more">
                <Icon name="squares" className="h-7 w-7" />
              </span>
              More
            </button>
          </div>

          {/* The job happening today */}
          {today && (
            <section className="mt-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold text-pj-slate-900">Your job today</h2>
                <Link href={`/bookings/${today.id}`} className="text-sm font-semibold text-pj-blue-600">
                  Track live →
                </Link>
              </div>
              <Link href={`/bookings/${today.id}`} className="pj-livecard block rounded-3xl p-4 transition hover:-translate-y-0.5">
                <div className="flex items-center gap-3">
                  <Avatar name={today.counterparty_name ?? "Worker"} src={null} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-pj-slate-900">
                      {today.counterparty_name?.split(" ")[0] ?? "Your worker"} {LIVE_WORD[today.status] ?? today.status.replace(/_/g, " ")}
                    </div>
                    <div className="truncate text-sm text-pj-slate-600">{today.service}</div>
                  </div>
                  <span className="pj-livedot" aria-hidden="true" />
                </div>
                <div className="mt-3 flex gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= (STEP[today.status] ?? 0) ? "bg-pj-blue-600" : "bg-pj-blue-100"}`} />
                  ))}
                </div>
              </Link>
              {active.length > 1 && (
                <Link href="/bookings" className="mt-2 inline-block text-sm font-semibold text-pj-blue-600">
                  +{active.length - 1} more booked →
                </Link>
              )}
            </section>
          )}

          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => startPost()} className="rounded-2xl bg-white p-4 text-left ring-1 ring-pj-slate-200 hover:ring-pj-blue-300">
              <Icon name="megaphone" className="h-6 w-6 text-pj-blue-600" />
              <strong className="mt-2 block text-pj-slate-900">Get offers</strong>
              <span className="text-sm text-pj-slate-500">Post your job free. Workers send you their price.</span>
            </button>
            <Link href="/browse" className="rounded-2xl bg-white p-4 text-left ring-1 ring-pj-slate-200 hover:ring-pj-blue-300">
              <Icon name="bolt" className="h-6 w-6 text-pj-blue-600" />
              <strong className="mt-2 block text-pj-slate-900">Book now</strong>
              <span className="text-sm text-pj-slate-500">Pick a verified worker, see their rates and book directly.</span>
            </Link>
          </div>
          <Link href="/jobs" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-pj-blue-600 hover:underline">
            <Icon name="briefcase" className="h-4 w-4" /> My jobs &amp; offers →
          </Link>
        </div>

        <div className="space-y-6">
          {activity && activity.jobs_today > 0 && (
            <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-100">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
              <span>
                <strong>{activity.jobs_today}</strong> {activity.jobs_today === 1 ? "job" : "jobs"} posted on PocketJobs today
              </span>
            </div>
          )}

          {activity && activity.recent_jobs.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold text-pj-slate-900">Just posted</h2>
              <div className="divide-y divide-pj-slate-100 rounded-2xl bg-white px-4 ring-1 ring-pj-slate-200">
                {activity.recent_jobs.slice(0, 4).map((j) => (
                  <div key={j.id} className="flex items-center gap-3 py-3">
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-pj-blue-50 text-pj-blue-600">
                      <Icon name="briefcase" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-pj-slate-900">{j.title}</div>
                      <div className="truncate text-xs text-pj-slate-500">{[prettyCategory(j.category), j.area, agoShort(j.created_at)].filter(Boolean).join(" · ")}</div>
                    </div>
                    {budgetLabel(j.budget_min, j.budget_max) && <span className="text-sm font-bold text-pj-slate-900">{budgetLabel(j.budget_min, j.budget_max)}</span>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {activity && activity.recent_completed.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold text-pj-slate-900">Recently done</h2>
              <div className="divide-y divide-pj-slate-100 rounded-2xl bg-white px-4 ring-1 ring-pj-slate-200">
                {activity.recent_completed.slice(0, 3).map((b) => (
                  <div key={b.id} className="flex items-center gap-3 py-3">
                    <span className="grid h-9 w-9 flex-none place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Icon name="check" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-pj-slate-900">
                        {prettyCategory(b.category) ?? "Job"} completed{b.area ? ` in ${b.area}` : ""}
                      </div>
                      <div className="text-xs text-pj-slate-500">{agoShort(b.completed_at)}</div>
                    </div>
                    {b.rating != null && <span className="text-sm font-bold text-pj-slate-900">★ {b.rating}</span>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-pj-slate-900">Top rated workers</h2>
              <Link href="/browse" className="text-sm font-semibold text-pj-blue-600">
                See all
              </Link>
            </div>
            {loading ? (
              <Loading />
            ) : providers.length === 0 ? (
              <Empty>No workers listed here yet. Post your job and we&apos;ll alert workers in that trade.</Empty>
            ) : (
              <div className="space-y-2.5">
                {providers.slice(0, 4).map((p) => (
                  <Link key={p.id} href={`/providers/${p.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-pj-slate-200 hover:ring-pj-blue-300">
                    <Avatar name={p.full_name} src={p.avatar_url} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-pj-slate-900">{p.full_name}</div>
                      <div className="truncate text-sm text-pj-slate-500">
                        {p.headline?.split("·")[0] ?? prettyCategory(p.primary_category)}
                        {p.rating ? ` · ★ ${p.rating}` : ""}
                      </div>
                    </div>
                    {money(p.hourly_rate) && (
                      <div className="font-extrabold text-pj-slate-900">
                        {money(p.hourly_rate)}
                        <span className="text-xs text-pj-slate-400">/hr</span>
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

/* ---------------- Provider ---------------- */
const shortName = (n: string) => {
  const p = n.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};

/** A job in the worker's list, as in the redesign: trade photo, client, title, price, tags, Make an offer. */
function JobTile({ j }: { j: OpenJob }) {
  const budget = budgetLabel(j.budget_min, j.budget_max);
  const tags = [j.when_text, j.location?.split(",")[0], `${j.bid_count} ${j.bid_count === 1 ? "offer" : "offers"}`].filter(Boolean) as string[];
  return (
    <Link href={`/work?job=${j.id}`} className="block rounded-3xl bg-white p-4 ring-1 ring-pj-slate-200 transition hover:-translate-y-0.5 hover:ring-pj-blue-300">
      <div className="flex items-center gap-3">
        <TradeThumb slug={j.category} size={48} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs text-pj-slate-500">
            {shortName(j.customer_name)}
            {j.customer_rating ? ` · ★ ${Number(j.customer_rating).toFixed(1)}` : " · New client"}
          </div>
          <div className="truncate font-bold text-pj-slate-900">{j.title}</div>
        </div>
      </div>
      <div className="mt-3 text-xl font-extrabold text-pj-slate-900">
        {budget ?? "Open to offers"} {budget && <span className="text-sm font-medium text-pj-slate-500">budget</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {j.category && <span className="rounded-full bg-pj-blue-50 px-2.5 py-1 text-xs font-semibold text-pj-blue-700">{prettyCategory(j.category)}</span>}
        {tags.map((t) => (
          <span key={t} className="max-w-[14rem] truncate rounded-full bg-pj-slate-100 px-2.5 py-1 text-xs font-medium text-pj-slate-600">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-pj-slate-100 pt-3">
        <span className={`text-xs font-bold ${j.has_my_bid || j.i_am_hired || j.bid_count === 0 ? "text-emerald-600" : "text-pj-slate-500"}`}>
          {j.i_am_hired ? "You're hired" : j.has_my_bid ? "Offer sent" : j.bid_count === 0 ? "Be the first" : "Open"}
        </span>
        <span className="rounded-full bg-pj-blue-600 px-4 py-2 text-sm font-semibold text-white">{j.has_my_bid || j.i_am_hired ? "View job" : "Make an offer"}</span>
      </div>
    </Link>
  );
}

/**
 * Worker home, from the app redesign: blue sky header with search and this week's earnings, trade
 * chips, one featured job picked for you, then the list of open jobs. On desktop the shortcuts sit
 * in a side column.
 */
function ProviderHome() {
  const { user } = useAuth();
  const [data, setData] = useState<ProviderDashboard | null>(null);
  const [jobs, setJobs] = useState<OpenJob[]>([]);
  const [q, setQ] = useState("");
  const [chip, setChip] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([api.providerDashboard(), api.providerOpenJobs().catch(() => ({ jobs: [] as OpenJob[] }))]).then(([d, j]) => {
      setData(d);
      setJobs(j.jobs);
    });
  }, []);
  if (!data || !user) return <Loading />;

  const rating = data.profile?.rating && Number(data.profile.rating) > 0 ? `★ ${Number(data.profile.rating).toFixed(1)}` : "New";
  const counts = new Map<string, number>();
  for (const j of jobs) if (j.category) counts.set(j.category, (counts.get(j.category) ?? 0) + 1);
  const chips = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([s]) => s);

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = jobs.filter((j) => {
    if (chip && j.category !== chip) return false;
    if (!words.length) return true;
    const hay = [j.title, j.description, j.location, j.when_text, prettyCategory(j.category), j.customer_name].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const featured = list.find((j) => !j.has_my_bid && !j.i_am_hired);
  const rest = list.filter((j) => j !== featured);
  const filtered = !!(words.length || chip);
  const featPhoto = featured ? tradePhoto(featured.category, true) : null;
  const featBudget = featured ? budgetLabel(featured.budget_min, featured.budget_max) : null;

  const stats = (
    <div className="rounded-3xl bg-white p-4 text-pj-slate-900 shadow-[0_14px_30px_-20px_rgba(15,23,42,.5)] lg:p-5">
      <div className="flex items-end justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-pj-slate-500">This week</div>
          <div className="text-3xl font-extrabold tracking-tight">{money(data.week_earnings) ?? "$0"}</div>
          <div className="text-sm text-pj-slate-500">
            {data.week_jobs ?? 0} {(data.week_jobs ?? 0) === 1 ? "job" : "jobs"} done
          </div>
        </div>
        <Link href="/earnings" className="rounded-full bg-pj-blue-50 px-3 py-1.5 text-sm font-semibold text-pj-blue-700">
          Wallet →
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-3 divide-x divide-pj-slate-100 rounded-2xl bg-pj-slate-50 py-2.5 text-center">
        <Link href="/schedule">
          <div className="text-lg font-extrabold">{data.active}</div>
          <div className="text-xs text-pj-slate-500">Active jobs</div>
        </Link>
        <Link href="/my-bids">
          <div className="text-lg font-extrabold">{data.bids_out}</div>
          <div className="text-xs text-pj-slate-500">Offers out</div>
        </Link>
        <Link href="/profile">
          <div className="text-lg font-extrabold">{rating}</div>
          <div className="text-xs text-pj-slate-500">Rating</div>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <SkyHeader name={user.full_name} avatar={user.avatar_url} city={user.city} locationLabel="Jobs near" accountHref="/profile">
        <div className="lg:mt-4 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-end lg:gap-10">
          <div>
            <p className="mt-5 text-sm text-white/90 lg:text-base">
              {greeting()}, {user.full_name.split(" ")[0]}
            </p>
            <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">Find your next job</h1>
            <label className="mt-4 flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-[0_10px_24px_-16px_rgba(15,23,42,.45)] lg:mt-6 lg:p-2 lg:pl-5">
              <SearchGlyph className="h-5 w-5 flex-none text-pj-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search jobs, areas, trades"
                aria-label="Search jobs"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-pj-slate-900 outline-none placeholder:text-pj-slate-400 lg:text-lg"
              />
              <Link href="/work" aria-label="All jobs and filters" className="grid h-11 w-11 flex-none place-items-center rounded-full bg-pj-blue-600 text-white hover:bg-pj-blue-700 lg:h-12 lg:w-12">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
                  <circle cx="16" cy="6" r="2" />
                  <circle cx="10" cy="12" r="2" />
                  <circle cx="18" cy="18" r="2" />
                </svg>
              </Link>
            </label>
          </div>
          <div className="mt-4 lg:mt-0">{stats}</div>
        </div>
      </SkyHeader>

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {[null, ...chips].map((c) => (
          <button
            key={c ?? "all"}
            type="button"
            onClick={() => setChip(c)}
            className={`flex-none rounded-full px-4 py-2 text-sm font-semibold transition ${chip === c ? "bg-pj-blue-600 text-white" : "bg-white text-pj-slate-700 ring-1 ring-pj-slate-200 hover:ring-pj-blue-300"}`}
          >
            {c ? prettyCategory(c) : "All jobs"}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div>
          {featured && (
            <section className="mb-6">
              <h2 className="mb-3 text-lg font-bold text-pj-slate-900">Picked for you</h2>
              <Link href={`/work?job=${featured.id}`} className="pj-feat relative block overflow-hidden rounded-[28px] p-5 text-white transition hover:-translate-y-0.5">
                {featPhoto && (
                  // eslint-disable-next-line @next/next/no-img-element -- local photo used as a soft backdrop
                  <img src={featPhoto} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-luminosity" />
                )}
                <div className="relative">
                  <div className="text-sm opacity-90">
                    {shortName(featured.customer_name)}
                    {featured.customer_rating ? ` · ★ ${Number(featured.customer_rating).toFixed(1)}` : " · New client"}
                  </div>
                  <div className="mt-1 text-2xl font-extrabold leading-tight">{featured.title}</div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {[prettyCategory(featured.category), featured.when_text, featured.location?.split(",")[0], `${featured.bid_count} ${featured.bid_count === 1 ? "offer" : "offers"}`]
                      .filter((t): t is string => !!t)
                      .map((t) => (
                        <span key={t} className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur">
                          {t}
                        </span>
                      ))}
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div className="text-3xl font-extrabold">
                      {featBudget ?? "Open"} <span className="text-sm font-medium opacity-90">{featBudget ? "budget" : "to offers"}</span>
                    </div>
                    <span className="flex-none rounded-full bg-white px-4 py-2.5 text-sm font-bold text-pj-blue-700">View job ↗</span>
                  </div>
                </div>
              </Link>
            </section>
          )}

          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-pj-slate-900">{filtered ? `${list.length} matching ${list.length === 1 ? "job" : "jobs"}` : "Job list"}</h2>
            <Link href="/work" className="text-sm font-semibold text-pj-blue-600">
              See all
            </Link>
          </div>
          {list.length === 0 ? (
            <Empty>{filtered ? "No jobs match that yet. We'll alert you when one is posted near you." : "No open jobs right now. We'll alert you when one is posted near you."}</Empty>
          ) : (
            <div className="grid gap-3 xl:grid-cols-2">
              {rest.slice(0, 12).map((j) => (
                <JobTile key={j.id} j={j} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-3xl bg-white p-2 ring-1 ring-pj-slate-200">
            {[
              { href: "/my-bids", icon: "megaphone" as const, t: "My offers", s: `${data.bids_out} waiting for an answer` },
              { href: "/schedule", icon: "calendar" as const, t: "Schedule", s: `${data.active} active ${data.active === 1 ? "job" : "jobs"}` },
              { href: "/earnings", icon: "cash" as const, t: "Wallet", s: "Earnings and payouts" },
              { href: "/profile", icon: "star" as const, t: "My profile", s: data.profile?.available === false ? "You're hidden from clients" : "What clients see" },
            ].map((r) => (
              <Link key={r.href} href={r.href} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-pj-slate-50">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-pj-blue-50 text-pj-blue-600">
                  <Icon name={r.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-pj-slate-900">{r.t}</span>
                  <span className="block truncate text-sm text-pj-slate-500">{r.s}</span>
                </span>
                <span className="text-pj-slate-400">›</span>
              </Link>
            ))}
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("pocky:open", { detail: "How do I win more jobs?" }))}
            className="flex w-full items-center gap-3 rounded-3xl bg-white p-4 text-left ring-1 ring-pj-slate-200 hover:ring-pj-blue-300"
          >
            <span className="grid h-14 w-14 flex-none place-items-center rounded-full bg-pj-blue-50 p-1">
              <PockyFace pose="wink" />
            </span>
            <span>
              <strong className="block text-pj-slate-900">Ask Pocky</strong>
              <span className="text-sm text-pj-slate-500">Tips to win more jobs and get paid faster.</span>
            </span>
          </button>
        </aside>
      </div>
    </>
  );
}

/* ---------------- Corporate ---------------- */
function CorporateHome({ name }: { name: string }) {
  const [data, setData] = useState<CorporateDashboard | null>(null);
  useEffect(() => {
    api.corporateDashboard().then(setData);
  }, []);
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader title={`Welcome, ${name.split(" ")[0]}`} subtitle="Your hiring at a glance." action={<Button href="/hiring/new">New request</Button>} />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-8">
        <Stat value={`$${data.month_spend}`} label="Spend this month" />
        <Stat value={data.active} label="Active requests" />
        <Stat value={data.this_month} label="Posted this month" />
      </div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-bold text-pj-slate-900">Recent requests</h2>
        <Link href="/hiring" className="text-sm font-semibold text-pj-blue-600">See all</Link>
      </div>
      {data.recent.length === 0 ? (
        <Empty>No requests yet. <Link href="/hiring/new" className="text-pj-blue-600 font-semibold">Post one →</Link></Empty>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {data.recent.map((r) => (
            <Card key={r.id}>
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-semibold text-pj-slate-900">{r.role_skill}</div>
                  <div className="text-sm text-pj-slate-500">{r.headcount} staff{r.site ? ` · ${r.site}` : ""}</div>
                </div>
                <Badge>{r.status}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- Admin ---------------- */
