"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { api } from "../../lib/api";
import { Card, Stat, PageHeader, Badge, Loading, Empty, Avatar } from "../../components/ui";
import { TrendChart, BarBreakdown, StatTile, Funnel, Delta, compact } from "../../components/charts";
import Button from "../../components/Button";
import Icon from "../../components/Icon";
import { QUICK_CATEGORIES, agoShort, budgetLabel, money, prettyCategory } from "../../lib/postJob";
import type {
  Booking,
  Provider,
  ProviderDashboard,
  OpenJob,
  CorporateDashboard,
  AdminMetrics,
} from "../../lib/types";

export default function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === "provider") return <ProviderHome />;
  if (user.role === "corporate") return <CorporateHome name={user.full_name} />;
  if (user.role === "admin") return <AdminHome />;
  return <CustomerHome name={user.full_name} />;
}

/* ---------------- Customer ---------------- */
type Activity = Awaited<ReturnType<typeof api.activity>>;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/**
 * Client home, the same as the phone app: built around one question, "What do you need done?",
 * two clear ways to hire, live marketplace activity, then the person's own bookings.
 */
function CustomerHome({ name }: { name: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.activity().then(setActivity).catch(() => setActivity(null));
    Promise.all([
      api.bookings().catch(() => ({ bookings: [] as Booking[] })),
      api.providers({ sort: "rating" }).catch(() => ({ providers: [] as Provider[] })),
    ]).then(([b, p]) => {
      setBookings(b.bookings);
      setProviders(p.providers.slice(0, 4));
      setLoading(false);
    });
  }, []);

  const startPost = (category?: string | null) => {
    const p = new URLSearchParams();
    if (category) p.set("category", category);
    if (category === null) p.set("pick", "1");
    if (q.trim()) p.set("q", q.trim());
    router.push(`/post-job${p.toString() ? `?${p}` : ""}`);
  };

  const active = bookings.filter((b) => b.status !== "completed" && b.status !== "cancelled");

  return (
    <>
      <p className="text-sm text-pj-slate-500">{greeting()},</p>
      <p className="text-2xl font-extrabold text-pj-slate-900">{name.split(" ")[0]}</p>

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          {/* The one question */}
          <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0B1A55] via-pj-blue-800 to-pj-blue-600 p-6 text-white sm:p-8">
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-pj-blue-400/25 blur-2xl" aria-hidden="true" />
            <h1 className="relative font-display text-4xl font-extrabold uppercase leading-[.92] sm:text-5xl">What do you need done?</h1>
            <p className="relative mt-2 text-blue-100">Tell us in a few words. Local workers send you offers.</p>
            <form
              className="relative mt-5 flex items-center gap-2 rounded-2xl bg-white p-1.5 pl-4"
              onSubmit={(e) => {
                e.preventDefault();
                startPost();
              }}
            >
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. fix a leaking tap"
                aria-label="Describe the job you need done"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-pj-slate-900 outline-none placeholder:text-pj-slate-400"
              />
              <button type="submit" aria-label="Start posting this job" className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-pj-blue-600 text-white hover:bg-pj-blue-700">
                <Icon name="arrow" className="h-5 w-5" strokeWidth={2.2} />
              </button>
            </form>
          </section>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {QUICK_CATEGORIES.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => startPost(c.slug)}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-white px-2 py-4 text-sm font-semibold text-pj-slate-700 ring-1 ring-pj-slate-200 transition hover:-translate-y-0.5 hover:ring-pj-blue-300"
              >
                <Icon name={c.icon} className="h-7 w-7 text-pj-blue-600" />
                {c.label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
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
          {active.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold text-pj-slate-900">Happening now</h2>
              <div className="space-y-2.5">
                {active.slice(0, 3).map((b) => (
                  <Link key={b.id} href={`/bookings/${b.id}`} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-pj-slate-200 hover:ring-pj-blue-300">
                    <div className="min-w-0">
                      <div className="font-semibold text-pj-slate-900">{b.service}</div>
                      <div className="text-sm text-pj-slate-500">{b.counterparty_name}</div>
                    </div>
                    <Badge color="blue">{b.status.replace(/_/g, " ")}</Badge>
                  </Link>
                ))}
              </div>
            </section>
          )}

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
                {providers.map((p) => (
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
function ProviderHome() {
  const [data, setData] = useState<ProviderDashboard | null>(null);
  const [jobs, setJobs] = useState<OpenJob[]>([]);
  useEffect(() => {
    Promise.all([api.providerDashboard(), api.providerOpenJobs()]).then(([d, j]) => {
      setData(d);
      setJobs(j.jobs.slice(0, 6));
    });
  }, []);
  if (!data) return <Loading />;
  const rating = data.profile?.rating && Number(data.profile.rating) > 0 ? data.profile.rating : "New";
  return (
    <>
      <PageHeader title="Your work" subtitle="Your jobs, offers and earnings at a glance." action={<Button href="/work">Find work</Button>} />
      <div className="relative mb-4 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0B1A55] to-pj-blue-600 p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-200">This week</p>
        <p className="mt-1 font-display text-5xl font-extrabold">{money(data.week_earnings) ?? "$0"}</p>
        <p className="text-sm text-blue-100">
          {data.week_jobs ?? 0} {(data.week_jobs ?? 0) === 1 ? "job" : "jobs"} completed
        </p>
      </div>
      <div className="mb-8 grid grid-cols-3 gap-3">
        <Stat value={data.active} label="Active jobs" />
        <Stat value={data.bids_out} label="Offers out" />
        <Stat value={rating} label="Rating" />
      </div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold text-pj-slate-900">New jobs near you</h2>
        <Link href="/work" className="text-sm font-semibold text-pj-blue-600">
          See all
        </Link>
      </div>
      {jobs.length === 0 ? (
        <Empty>No open jobs right now. We&apos;ll alert you when one is posted near you.</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {jobs.map((j) => (
            <Link key={j.id} href={`/work?job=${j.id}`} className="rounded-2xl bg-white p-4 ring-1 ring-pj-slate-200 transition hover:-translate-y-0.5 hover:ring-pj-blue-300">
              <div className="flex items-start justify-between gap-3">
                {j.category ? <Badge>{prettyCategory(j.category)}</Badge> : <span />}
                <span className="whitespace-nowrap font-extrabold text-pj-slate-900">{budgetLabel(j.budget_min, j.budget_max) ?? "Open to offers"}</span>
              </div>
              <div className="mt-2 font-semibold text-pj-slate-900">{j.title}</div>
              <div className="text-sm text-pj-slate-500">{[j.location, j.when_text].filter(Boolean).join(" · ")}</div>
              {j.has_my_bid && <div className="mt-2 text-xs font-bold text-emerald-600">Offer sent</div>}
            </Link>
          ))}
        </div>
      )}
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
/** Minutes → a duration a person can read at a glance ("6 min", "3h 20m", "2d"). */
function fmtMins(mins: number): string {
  if (mins < 60) return `${Math.max(1, Math.round(mins))} min`;
  const h = mins / 60;
  if (h < 24) {
    const whole = Math.floor(h);
    const rem = Math.round(mins - whole * 60);
    return rem ? `${whole}h ${rem}m` : `${whole}h`;
  }
  return `${Math.round(h / 24)}d`;
}

function AdminHome() {
  const [m, setM] = useState<AdminMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .adminMetrics()
      .then(setM)
      .catch((e: Error) => setError(e?.message || "Could not load metrics"));
  }, []);

  if (error) return <Empty>{error}</Empty>;
  if (!m) return <Loading />;

  const money = (n: number) => `$${compact(Math.round(n))}`;

  return (
    <>
      <PageHeader
        title="Admin overview"
        subtitle="Platform health at a glance — people, demand, fulfilment and money."
        action={<Button href="/admin">Open moderation</Button>}
      />

      {/* Headline */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatTile
          label="Total signups"
          value={compact(m.total_users)}
          sub={`+${m.new_users_today} today · +${m.new_users_7d} this week`}
          tone={m.new_users_today > 0 ? "good" : "default"}
        />
        <StatTile label="Active jobs" value={compact(m.active_jobs)} sub={`${m.total_jobs} posted all-time`} />
        <StatTile
          label="Jobs in progress"
          value={compact(m.active_bookings)}
          sub={`${m.completed_bookings} completed`}
        />
        <StatTile
          label="Cash volume"
          value={money(m.cash_volume)}
          sub="Completed jobs, paid in cash"
        />
      </div>

      {/* Is the marketplace actually working? Volume alone hides a dead marketplace:
          a healthy job count means nothing if most posts never get an offer. */}
      <h2 className="text-lg font-bold text-pj-slate-900 mb-1">Marketplace health</h2>
      <p className="text-sm text-pj-slate-500 mb-3">
        Whether a posted job turns into real work — and how fast.
      </p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatTile
          label="Fill rate"
          value={`${m.fill_rate_pct}%`}
          sub={`${m.completed_bookings + m.active_bookings} of ${m.total_jobs} jobs reached a hire`}
          tone={m.fill_rate_pct >= 60 ? "good" : m.fill_rate_pct >= 30 ? "warn" : "warn"}
        />
        <StatTile
          label="Jobs getting offers"
          value={`${m.offer_rate_pct}%`}
          sub={`${m.jobs_no_offers} never got a single offer`}
          tone={m.offer_rate_pct >= 70 ? "good" : "warn"}
        />
        <StatTile
          label="Time to first offer"
          value={m.median_mins_to_first_offer ? `${fmtMins(m.median_mins_to_first_offer)}` : "—"}
          sub="Median, when an offer comes"
          tone={m.median_mins_to_first_offer && m.median_mins_to_first_offer <= 60 ? "good" : "default"}
        />
        <StatTile
          label="Time to hire"
          value={m.median_mins_to_hire ? `${fmtMins(m.median_mins_to_hire)}` : "—"}
          sub="Median, post → booked"
          tone={m.median_mins_to_hire && m.median_mins_to_hire <= 240 ? "good" : "default"}
        />
      </div>

      {/* Direction of travel. Totals can look fine while the trend has fallen off a cliff. */}
      <h2 className="text-lg font-bold text-pj-slate-900 mb-1">This week vs last</h2>
      <p className="text-sm text-pj-slate-500 mb-3">Last 7 days compared with the 7 before.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatTile
          label="Signups"
          value={compact(m.growth.signups.now)}
          sub={<Delta now={m.growth.signups.now} prev={m.growth.signups.prev} />}
        />
        <StatTile
          label="Jobs posted"
          value={compact(m.growth.jobs.now)}
          sub={<Delta now={m.growth.jobs.now} prev={m.growth.jobs.prev} />}
        />
        <StatTile
          label="Cash volume"
          value={money(m.growth.gmv.now)}
          sub={<Delta now={m.growth.gmv.now} prev={m.growth.gmv.prev} />}
        />
        <StatTile
          label="Repeat customers"
          value={`${m.repeat_rate_pct}%`}
          sub={`${m.repeat_customers} of ${m.customers_who_posted} posted more than once`}
          tone={m.repeat_rate_pct >= 30 ? "good" : "default"}
        />
      </div>

      {/* Money — jobs settle in cash off-platform, so revenue is top-ups + commission */}
      <h2 className="text-lg font-bold text-pj-slate-900 mb-3">Revenue</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatTile label="Top-up revenue" value={money(m.topup_revenue)} sub="Collected from providers" />
        <StatTile
          label="Commission earned"
          value={money(m.commission_earned)}
          sub="10% of jobs taken"
          tone={m.commission_earned > 0 ? "good" : "default"}
        />
        <StatTile label="Unspent credit" value={money(m.unspent_credit)} sub="Prepaid, not yet used" />
        <StatTile
          label="Top-ups pending"
          value={m.pending_topups}
          sub="Awaiting confirmation"
          tone={m.pending_topups ? "warn" : "default"}
        />
      </div>

      {/* Needs attention */}
      <h2 className="text-lg font-bold text-pj-slate-900 mb-3">Needs attention</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatTile
          label="Pending verifications"
          value={m.pending_verifications}
          sub={m.pending_verifications ? "Providers awaiting review" : "Queue clear"}
          tone={m.pending_verifications ? "warn" : "good"}
        />
        <StatTile
          label="Open disputes"
          value={m.open_disputes}
          sub={m.open_disputes ? "Need resolution" : "None open"}
          tone={m.open_disputes ? "warn" : "good"}
        />
        <StatTile
          label="Open jobs, no offers"
          value={m.open_jobs_without_bids}
          sub="Unmet demand"
          tone={m.open_jobs_without_bids ? "warn" : "good"}
        />
        <StatTile
          label="Stale jobs"
          value={m.stale_jobs_no_offers}
          sub="Open >48h with no offers"
          tone={m.stale_jobs_no_offers ? "warn" : "good"}
        />
        <StatTile
          label="Done, unpaid"
          value={m.completed_unpaid}
          sub="Provider hasn't confirmed cash"
          tone={m.completed_unpaid ? "warn" : "good"}
        />
        <StatTile
          label="Jobs in flight"
          value={m.bookings_in_flight}
          sub="Confirmed → in progress"
        />
      </div>

      {/* The single most useful view on this page: signing up is not the same as being
          able to work. Highlighting the biggest drop-off turns a wall of numbers into
          one clear thing to fix. */}
      <div className="grid lg:grid-cols-2 gap-6 mb-8">
        <Card>
          <h2 className="font-bold text-pj-slate-900">Provider activation</h2>
          <p className="text-sm text-pj-slate-500 mb-5">
            A provider must finish onboarding, be cleared to work and hold wallet credit
            before they can make a single offer.
          </p>
          <Funnel
            stages={[
              { label: "Signed up", value: m.funnel.signed_up },
              { label: "Onboarded", value: m.funnel.onboarded, note: "picked a trade & services" },
              { label: "Cleared", value: m.funnel.permitted, note: "permitted to work" },
              { label: "Funded", value: m.funnel.funded, note: "has credit to make offers" },
              { label: "Made an offer", value: m.funnel.made_offer },
              { label: "Worked", value: m.funnel.worked },
            ]}
          />
        </Card>

        <Card>
          <h2 className="font-bold text-pj-slate-900">Supply vs demand</h2>
          <p className="text-sm text-pj-slate-500 mb-5">
            Ordered by unanswered demand. &ldquo;Can work&rdquo; counts only providers holding
            credit — the rest cannot make an offer.
          </p>
          {m.supply_demand.length === 0 ? (
            <Empty>No jobs posted yet.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-pj-slate-400">
                    <th className="pb-2 font-semibold">Trade</th>
                    <th className="pb-2 text-right font-semibold">Jobs</th>
                    <th className="pb-2 text-right font-semibold">Unanswered</th>
                    <th className="pb-2 text-right font-semibold">Providers</th>
                    <th className="pb-2 text-right font-semibold">Can work</th>
                  </tr>
                </thead>
                <tbody>
                  {m.supply_demand.map((r) => (
                    <tr key={r.trade} className="border-t border-pj-slate-100">
                      <td className="py-2 capitalize text-pj-slate-700">{r.trade.replace(/-/g, " ")}</td>
                      <td className="py-2 text-right tabular-nums text-pj-slate-900">{r.jobs}</td>
                      <td
                        className={`py-2 text-right tabular-nums font-semibold ${
                          r.unanswered > 0 ? "text-amber-700" : "text-pj-slate-400"
                        }`}
                      >
                        {r.unanswered}
                      </td>
                      <td className="py-2 text-right tabular-nums text-pj-slate-500">{r.providers}</td>
                      <td
                        className={`py-2 text-right tabular-nums font-semibold ${
                          r.can_take_work === 0 ? "text-red-600" : "text-pj-slate-900"
                        }`}
                      >
                        {r.can_take_work}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Trends */}
      <div className="grid lg:grid-cols-2 gap-6 mb-8">
        <Card>
          <div className="flex items-baseline justify-between mb-7">
            <h2 className="font-bold text-pj-slate-900">Signups</h2>
            <span className="text-xs text-pj-slate-500">Last 30 days · {m.new_users_30d} total</span>
          </div>
          <TrendChart data={m.signups_series} noun="signups" />
        </Card>
        <Card>
          <div className="flex items-baseline justify-between mb-7">
            <h2 className="font-bold text-pj-slate-900">Jobs posted</h2>
            <span className="text-xs text-pj-slate-500">Last 30 days · {m.jobs_7d} this week</span>
          </div>
          <TrendChart data={m.jobs_series} noun="jobs" />
        </Card>
      </div>

      {/* Breakdowns */}
      <div className="grid lg:grid-cols-3 gap-6 mb-8">
        <Card>
          <h2 className="font-bold text-pj-slate-900 mb-4">Users by role</h2>
          <BarBreakdown
            items={[
              { label: "Customers", value: m.customers },
              { label: "Providers", value: m.providers },
              { label: "Corporates", value: m.corporates },
              { label: "Admins", value: m.admins },
            ]}
          />
        </Card>
        <Card>
          <h2 className="font-bold text-pj-slate-900 mb-4">Jobs by status</h2>
          <BarBreakdown
            items={[
              { label: "Open", value: m.active_jobs },
              { label: "Assigned", value: m.assigned_jobs },
              { label: "Completed", value: m.completed_jobs },
              { label: "Cancelled", value: m.cancelled_jobs },
            ]}
          />
        </Card>
        <Card>
          <h2 className="font-bold text-pj-slate-900 mb-4">Top job categories</h2>
          <BarBreakdown items={m.top_categories.map((c) => ({ label: c.category, value: c.count }))} />
        </Card>
      </div>

      {/* Marketplace health */}
      <h2 className="text-lg font-bold text-pj-slate-900 mb-3">Marketplace health</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatTile label="Total offers" value={compact(m.total_bids)} sub={`${m.avg_bids_per_job} avg per job`} />
        <StatTile
          label="Verified providers"
          value={`${m.verified_providers}/${m.providers}`}
          sub="ID-verified"
          tone={m.providers && m.verified_providers === 0 ? "warn" : "default"}
        />
        <StatTile
          label="Avg rating"
          value={m.total_reviews ? `${m.avg_rating.toFixed(1)}★` : "—"}
          sub={`${m.total_reviews} review${m.total_reviews === 1 ? "" : "s"}`}
        />
        <StatTile label="Bookings" value={compact(m.total_bookings)} sub={`${m.cancelled_bookings} cancelled`} />
      </div>

      {/* Recent signups */}
      <h2 className="text-lg font-bold text-pj-slate-900 mb-3">Recent signups</h2>
      {m.recent_users.length === 0 ? (
        <Empty>No signups yet.</Empty>
      ) : (
        <div className="rounded-2xl border border-pj-slate-200 bg-white overflow-hidden">
          <ul className="divide-y divide-pj-slate-100">
            {m.recent_users.map((u) => (
              <li key={u.id} className="flex items-center gap-3 p-4">
                <Avatar src={u.avatar_url} name={u.full_name} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-pj-slate-900 truncate">{u.full_name}</div>
                  <div className="text-sm text-pj-slate-500 truncate">{u.email ?? "—"}</div>
                </div>
                <Badge color={u.role === "provider" ? "green" : u.role === "admin" ? "amber" : "blue"}>
                  {u.role}
                </Badge>
                <div className="hidden sm:block w-20 text-right text-xs text-pj-slate-500 tabular-nums">
                  {new Date(u.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
