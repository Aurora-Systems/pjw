"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import { Field, inputClass } from "../../components/ui";
import Button from "../../components/Button";
import CategoryPicker from "../../components/CategoryPicker";
import ShareButton from "../../components/ShareButton";
import Icon from "../../components/Icon";
import { SkyHeader, SearchGlyph, TradeThumb, tradePhoto } from "../../components/Sky";
import { budgetText, jobSharePath, jobShareText } from "../../lib/share";
import { budgetLabel, prettyCategory } from "../../lib/postJob";
import type { Category, OpenJob } from "../../lib/types";

/**
 * Worker home for finding work, as in the app redesign: "Jobs near you", trade chips, then
 * clean job cards (title and budget first, where and when, offers so far, the client). Tapping a
 * card opens the job details sheet with the budget card and "Make an offer".
 */
export default function WorkPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<OpenJob[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState<string>();
  // The feed shows every trade by default so it never opens empty; "my trade" is an opt-in filter.
  const [mineOnly, setMineOnly] = useState(false);
  const [q, setQ] = useState("");
  // Arriving from the header search (/work?q=…): start with that search.
  useEffect(() => {
    const seed = new URLSearchParams(window.location.search).get("q");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the URL once on mount
    if (seed) setQ(seed);
  }, []);
  const [loading, setLoading] = useState(true);
  const [moreTrades, setMoreTrades] = useState(false);
  const [detail, setDetail] = useState<OpenJob | null>(null);
  const [offerJob, setOfferJob] = useState<OpenJob | null>(null);
  // Arriving from a shared job link (/work?job=…): open that job once it loads.
  const [sharedJobId, setSharedJobId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("job")
  );

  useEffect(() => {
    api.categories().then((c) => setCategories(c.categories));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { jobs } = await api.providerOpenJobs({ category, q: q || undefined, mine: mineOnly });
    setJobs(jobs);
    setLoading(false);
    if (sharedJobId) {
      const shared = jobs.find((j) => j.id === sharedJobId);
      if (shared) setDetail(shared);
      setSharedJobId(null);
    }
  }, [category, q, mineOnly, sharedJobId]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // Chips: the trades that actually have open jobs right now, busiest first.
  const counts = new Map<string, number>();
  for (const j of jobs) if (j.category) counts.set(j.category, (counts.get(j.category) ?? 0) + 1);
  const chipSlugs = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug).slice(0, 6);
  if (category && !chipSlugs.includes(category)) chipSlugs.unshift(category);
  const nameOf = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? prettyCategory(slug) ?? slug;
  const pick = (slug?: string) => {
    setCategory(slug);
    setMineOnly(false);
  };
  const city = (user as { city?: string | null } | null)?.city;

  return (
    <div className="mx-auto max-w-5xl">
      <SkyHeader name={user?.full_name ?? ""} avatar={user?.avatar_url} city={city} locationLabel="Open jobs near" accountHref="/profile">
        <h1 className="mt-5 text-[28px] font-extrabold leading-[1.1] tracking-tight text-white sm:text-4xl">Jobs near you</h1>
        <div className="mt-4 flex items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-[0_10px_24px_-16px_rgba(15,23,42,.45)]">
          <SearchGlyph className="h-5 w-5 flex-none text-pj-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px] text-pj-slate-900 outline-none placeholder:text-pj-slate-400"
            placeholder="Search jobs, like “leaking tap” or “painting”"
            aria-label="Search available jobs"
          />
          <button
            onClick={() => setMoreTrades((v) => !v)}
            aria-label="Filter by trade"
            aria-expanded={moreTrades}
            className={`grid h-11 w-11 flex-none place-items-center rounded-full transition ${moreTrades ? "bg-pj-slate-900 text-white" : "bg-pj-blue-600 text-white hover:bg-pj-blue-700"}`}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="10" cy="12" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </button>
        </div>
      </SkyHeader>

      {/* Trade chips */}
      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip on={!category && !mineOnly} onClick={() => pick(undefined)}>All</Chip>
        <Chip on={mineOnly} onClick={() => { setCategory(undefined); setMineOnly(!mineOnly); }}>My trade</Chip>
        {chipSlugs.map((slug) => (
          <Chip key={slug} on={category === slug} onClick={() => pick(category === slug ? undefined : slug)}>
            {nameOf(slug)}
          </Chip>
        ))}
        <Chip on={moreTrades} onClick={() => setMoreTrades((v) => !v)}>More trades…</Chip>
      </div>

      {moreTrades && (
        <div className="mt-3 rounded-2xl border border-pj-slate-200 bg-white p-3">
          <CategoryPicker
            categories={categories}
            value={category}
            onChange={(slug) => {
              pick(slug);
              setMoreTrades(false);
            }}
            includeAll
            allLabel="All trades"
            placeholder="Search trades…"
          />
        </div>
      )}

      <div className="mt-5 flex items-center justify-between text-sm text-pj-slate-500">
        <span>{loading ? "Looking…" : `${jobs.length} open ${jobs.length === 1 ? "job" : "jobs"}`}</span>
        <span>Newest first</span>
      </div>

      {loading && jobs.length === 0 ? (
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="mt-3 rounded-3xl border border-pj-slate-200 bg-white p-8 text-center">
          <div className="text-lg font-bold text-pj-slate-900">No open jobs here right now</div>
          <p className="mt-1 text-sm text-pj-slate-500">
            {q ? `Nothing matches “${q}”.` : mineOnly || category ? "Try All to see every trade." : "New jobs come in all day. We'll notify you."}
          </p>
          {(q || mineOnly || category) && (
            <button onClick={() => { setQ(""); pick(undefined); }} className="mt-4 rounded-full bg-pj-blue-600 px-5 py-2.5 text-sm font-semibold text-white">
              Show all jobs
            </button>
          )}
        </div>
      ) : (
        <div className={`mt-3 grid gap-3 transition-opacity lg:grid-cols-2 ${loading ? "opacity-60" : ""}`}>
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} onOpen={() => setDetail(j)} />
          ))}
        </div>
      )}

      {detail && (
        <JobSheet
          job={detail}
          onClose={() => setDetail(null)}
          onOffer={() => {
            setOfferJob(detail);
            setDetail(null);
          }}
        />
      )}
      {offerJob && <OfferModal job={offerJob} onClose={() => setOfferJob(null)} onDone={() => { setOfferJob(null); load(); }} />}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${on ? "bg-pj-blue-600 text-white" : "bg-white text-pj-slate-700 ring-1 ring-pj-slate-200 hover:ring-pj-blue-300"}`}
    >
      {children}
    </button>
  );
}

function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
}
const AV = ["#7C3AED", "#0EA5E9", "#2563EB", "#D97706", "#059669", "#DB2777"];
function ClientDot({ name }: { name: string }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return (
    <span className="grid h-8 w-8 flex-none place-items-center rounded-full text-xs font-bold text-white" style={{ background: AV[h % AV.length] }}>
      {initials(name)}
    </span>
  );
}
const firstNameInitial = (name: string) => {
  const p = name.trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};

function StatusTag({ job }: { job: OpenJob }) {
  if (job.i_am_hired) return <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">You&apos;re hired</span>;
  if (job.has_my_bid) return <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Offer sent</span>;
  if (job.bid_count === 0) return <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Be first</span>;
  return <span className="rounded-full bg-pj-blue-50 px-3 py-1 text-xs font-bold text-pj-blue-700">Open</span>;
}

function JobCard({ job: j, onOpen }: { job: OpenJob; onOpen: () => void }) {
  const budget = budgetLabel(j.budget_min, j.budget_max);
  const left = (j.workers_needed ?? 1) > 1 ? Math.max(0, (j.workers_needed ?? 1) - (j.hired_count ?? 0)) : null;
  return (
    <button onClick={onOpen} className="block h-full w-full rounded-3xl bg-white p-5 text-left ring-1 ring-pj-slate-200 transition hover:-translate-y-0.5 hover:ring-pj-blue-300">
      <div className="flex items-start justify-between gap-4">
        <TradeThumb slug={j.category} size={52} />
        <div className="min-w-0 flex-1">
          <div className="text-lg font-bold leading-snug text-pj-slate-900">{j.title}</div>
          {j.category && <div className="mt-0.5 text-sm text-pj-slate-500">{prettyCategory(j.category)}</div>}
        </div>
        <div className="flex-none text-right">
          <div className="text-xl font-extrabold text-pj-slate-900">{budget ?? "Open"}</div>
          <div className="text-xs text-pj-slate-500">{budget ? "budget" : "to offers"}</div>
        </div>
      </div>
      <div className="mt-3 space-y-1.5 text-sm text-pj-slate-600">
        {j.location && (
          <div className="flex items-center gap-2">
            <Icon name="pin" className="h-4 w-4 text-pj-slate-400" />
            {j.location}
          </div>
        )}
        {j.when_text && (
          <div className="flex items-center gap-2">
            <Icon name="calendar" className="h-4 w-4 text-pj-slate-400" />
            {j.when_text}
          </div>
        )}
        <div className="flex items-center gap-2">
          <Icon name="chat" className="h-4 w-4 text-pj-slate-400" />
          {j.bid_count} {j.bid_count === 1 ? "offer" : "offers"}
          {left !== null && <span className="text-amber-700"> · {left} of {j.workers_needed} places left</span>}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-pj-slate-100 pt-3">
        <div className="flex items-center gap-2 text-sm text-pj-slate-600">
          <ClientDot name={j.customer_name} />
          {firstNameInitial(j.customer_name)}
          {j.customer_rating ? <span>· ★ {Number(j.customer_rating).toFixed(1)}</span> : <span className="text-pj-slate-400">· New client</span>}
        </div>
        <StatusTag job={j} />
      </div>
    </button>
  );
}

/** Job details, as in the redesign: status, title, client, where / when / how many, the budget card. */
function JobSheet({ job: j, onClose, onOffer }: { job: OpenJob; onClose: () => void; onOffer: () => void }) {
  const budget = budgetLabel(j.budget_min, j.budget_max);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const can = !j.has_my_bid && !j.i_am_hired;
  const hero = tradePhoto(j.category, true);
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={j.title} className="h-full w-full max-w-lg overflow-y-auto bg-white">
        <div className="relative h-60 bg-pj-blue-50 sm:h-64">
          {hero ? (
            // eslint-disable-next-line @next/next/no-img-element -- local trade photo
            <img src={hero} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="pj-sky h-full w-full" />
          )}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
            <button onClick={onClose} aria-label="Back" className="grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <Link href="/sos" className="pj-sos" aria-label="Emergency SOS">
                SOS
              </Link>
              <span className="rounded-full bg-white">
                <ShareButton
                  path={jobSharePath(j.id)}
                  title={j.title}
                  text={jobShareText({ title: j.title, budget: budgetText(j.budget_min, j.budget_max) })}
                  size="sm"
                />
              </span>
            </div>
          </div>
        </div>
        <div className="relative -mt-7 rounded-t-[28px] bg-white px-5 pb-6 pt-1 sm:px-6">
        <div className="mt-5 flex gap-2 text-xs font-bold">
          <span className="rounded-full bg-pj-blue-600 px-3 py-1 text-white">Open</span>
          {j.has_my_bid && <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">Your offer is in</span>}
          {j.i_am_hired && <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">You&apos;re hired</span>}
        </div>
        <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-pj-slate-900">{j.title}</h2>
        <div className="mt-3 flex items-center gap-2 text-sm text-pj-slate-600">
          <ClientDot name={j.customer_name} />
          <span className="font-semibold text-pj-slate-900">{firstNameInitial(j.customer_name)}</span>
          {j.customer_rating ? (
            <span>· ★ {Number(j.customer_rating).toFixed(1)} ({j.customer_reviews_count ?? 0} reviews)</span>
          ) : (
            <span>· New client</span>
          )}
        </div>

        <div className="mt-5 divide-y divide-pj-slate-100 border-y border-pj-slate-100">
          <Row icon="pin" title={j.location || "Harare"} sub="Exact address shared when you're hired" />
          <Row icon="calendar" title={j.when_text || "Flexible"} sub="When the client needs it" />
          <Row
            icon="users"
            title={`${j.workers_needed ?? 1} worker${(j.workers_needed ?? 1) === 1 ? "" : "s"} needed`}
            sub={`${j.bid_count} ${j.bid_count === 1 ? "offer" : "offers"} so far`}
          />
        </div>

        <div className="mt-5 rounded-3xl bg-pj-blue-600 p-5 text-white">
          <div className="text-sm font-semibold opacity-90">Job budget</div>
          <div className="mt-1 text-4xl font-extrabold">{budget ?? "Open to offers"}</div>
          <p className="mt-2 text-sm opacity-90">You can offer more or less. The client pays you in cash when the job is done.</p>
          {can ? (
            <button onClick={onOffer} className="mt-4 w-full rounded-full bg-white py-3.5 text-base font-bold text-pj-blue-700 hover:bg-pj-blue-50">
              Make an offer
            </button>
          ) : (
            <div className="mt-4 w-full rounded-full bg-white/20 py-3.5 text-center text-base font-bold">
              {j.i_am_hired ? "You're hired on this job" : "Offer sent. We'll tell you if they pick you."}
            </div>
          )}
        </div>

        {j.description && (
          <div className="mt-6">
            <div className="text-lg font-bold text-pj-slate-900">Details</div>
            <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-pj-slate-600">{j.description}</p>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

function Row({ icon, title, sub }: { icon: "pin" | "calendar" | "users"; title: string; sub: string }) {
  return (
    <div className="flex items-start gap-3 py-3.5">
      <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-pj-blue-50 text-pj-blue-600">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <div className="font-semibold text-pj-slate-900">{title}</div>
        <div className="text-sm text-pj-slate-500">{sub}</div>
      </div>
    </div>
  );
}

const BOOST_FEE = 0.5;

function OfferModal({ job, onClose, onDone }: { job: OpenJob; onClose: () => void; onDone: () => void }) {
  const [price, setPrice] = useState("");
  const [when, setWhen] = useState("Today");
  const [message, setMessage] = useState("");
  const [boost, setBoost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Boosting spends real wallet money, so it gets an explicit confirm before anything is charged.
  const [confirmingBoost, setConfirmingBoost] = useState(false);

  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.submitBid(job.id, { price: Number(price), start_text: when, message: message || undefined, boosted: boost });
      onDone();
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not send your offer.");
      setBusy(false);
      setConfirmingBoost(false);
    }
  };

  const submit = () => {
    if (!price) return setErr("Enter your price.");
    if (boost) return setConfirmingBoost(true);
    void send();
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        {confirmingBoost ? (
          <>
            <h3 className="text-lg font-bold text-pj-slate-900">Boost this offer for ${BOOST_FEE.toFixed(2)}?</h3>
            <p className="text-sm text-pj-slate-500 mt-2">
              ${BOOST_FEE.toFixed(2)} will be deducted from your PocketJobs wallet. Your offer appears at
              the top of this job&apos;s list for 1 hour.
            </p>
            {err && <p className="text-sm text-red-600 mt-3">{err}</p>}
            <div className="flex gap-2 mt-5">
              <Button className="flex-1" disabled={busy} onClick={send}>
                {busy ? "Sending…" : `Confirm — $${BOOST_FEE.toFixed(2)}`}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setConfirmingBoost(false)}>Cancel</Button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-lg font-bold text-pj-slate-900">Your offer</h3>
            <p className="text-sm text-pj-slate-500 mb-4">{job.title} · budget ${job.budget_min ?? "?"}–{job.budget_max ?? "?"}</p>
            <div className="space-y-4">
              <Field label="Your price ($)"><input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className={inputClass} /></Field>
              <Field label="When can you start?"><input value={when} onChange={(e) => setWhen(e.target.value)} className={inputClass} /></Field>
              <Field label="Message (optional)"><textarea value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} rows={2} /></Field>
              <label className="flex items-center gap-2 text-sm text-pj-slate-700">
                <input type="checkbox" checked={boost} onChange={(e) => setBoost(e.target.checked)} className="h-4 w-4 rounded border-pj-slate-300 text-pj-blue-600" />
                ⚡ Boost this offer (+${BOOST_FEE.toFixed(2)}) — appears at top for 1 hour
              </label>
              {err && <p className="text-sm text-red-600">{err}</p>}
              <div className="flex gap-2">
                <Button className="flex-1" disabled={busy} onClick={submit}>{busy ? "Sending…" : "Send offer"}</Button>
                <Button variant="ghost" onClick={onClose}>Cancel</Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
