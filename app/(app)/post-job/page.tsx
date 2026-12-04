"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "../../lib/api";
import { uploadFile } from "../../lib/upload";
import CategoryPicker from "../../components/CategoryPicker";
import Icon from "../../components/Icon";
import {
  AREAS,
  GENERIC_TEMPLATES,
  QUICK_CATEGORIES,
  TITLE_TEMPLATES,
  WHEN_CHOICES,
  clearDraft,
  emptyDraft,
  loadDraft,
  saveDraft,
  type PostDraft,
} from "../../lib/postJob";
import type { Category, Job } from "../../lib/types";

const STEPS = ["What", "Where", "When", "Budget"] as const;
const DEFAULT_BUDGETS = [10, 20, 30, 50];
const NEAR_ME = "Near my current location";

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

const chip = (on: boolean) =>
  `rounded-full border px-4 py-2.5 text-[15px] font-semibold transition ${
    on ? "border-pj-blue-600 bg-pj-blue-600 text-white" : "border-pj-slate-200 bg-white text-pj-slate-700 hover:border-pj-blue-300"
  }`;
const row = (on: boolean) =>
  `w-full rounded-2xl border px-4 py-3.5 text-left text-[15px] font-semibold transition ${
    on ? "border-pj-blue-600 bg-pj-blue-600 text-white" : "border-pj-slate-200 bg-white text-pj-slate-800 hover:border-pj-blue-300"
  }`;
const input =
  "w-full rounded-2xl border border-pj-slate-200 bg-white px-4 py-3.5 text-[15px] text-pj-slate-900 outline-none focus:border-pj-blue-500 focus:ring-2 focus:ring-pj-blue-100";
const label = "mt-6 mb-2 block text-sm font-bold text-pj-slate-700";

/**
 * Guided "post a job", the same flow as the phone app: one question per screen
 * (what → where → when → budget), a progress bar, one-tap answers and a draft saved on every change.
 * Entry points: the dashboard hero and tiles link here with ?category=, ?q=, ?desc= or ?pick=1
 * (the help buddy uses the same links to fill the form in for people).
 */
function PostJob() {
  const router = useRouter();
  const qs = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [step, setStep] = useState(0);
  const [d, setD] = useState<PostDraft>(emptyDraft());
  const [restored, setRestored] = useState(false);
  const [guide, setGuide] = useState<{ low: number; typical: number; high: number } | null>(null);
  const [customBudget, setCustomBudget] = useState("");
  const [addingPhoto, setAddingPhoto] = useState(false);
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posted, setPosted] = useState<{ job: Job; notified?: number } | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  const set = (patch: Partial<PostDraft>) => setD((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    api.categories().then((c) => setCategories(c.categories)).catch(() => setError("Could not load categories. Check your connection and try again."));
  }, []);

  // Start from the link, or pick up an unfinished draft.
  const linkKey = qs.toString();
  useEffect(() => {
    const category = qs.get("category") ?? undefined;
    const q = qs.get("q")?.trim() ?? "";
    const desc = qs.get("desc")?.trim() ?? "";
    const pick = qs.get("pick") === "1";
    /* eslint-disable react-hooks/set-state-in-effect -- seeding the form from the URL once per link */
    setPosted(null);
    setError(null);
    setStep(0);
    if (category || q || desc || pick) {
      setD({ ...emptyDraft(), category, title: q, description: desc });
      setRestored(false);
    } else {
      const draft = loadDraft();
      if (draft) {
        setD(draft);
        setRestored(true);
      }
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkKey]);

  useEffect(() => {
    if (!posted && (d.title || d.category)) saveDraft(d);
  }, [d, posted]);

  useEffect(() => {
    if (!d.category) return;
    let live = true;
    api
      .priceGuide(d.category)
      .then((r) => live && setGuide(r.guide))
      .catch(() => live && setGuide(null));
    return () => {
      live = false;
    };
  }, [d.category]);

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  const catName = useMemo(
    () => (d.category ? categories.find((c) => c.slug === d.category)?.name ?? QUICK_CATEGORIES.find((c) => c.slug === d.category)?.label : undefined),
    [categories, d.category]
  );
  const templates = (d.category && TITLE_TEMPLATES[d.category]) || GENERIC_TEMPLATES;
  const shownGuide = d.category ? guide : null;
  const budgetChips = shownGuide ? Array.from(new Set([shownGuide.low, shownGuide.typical, shownGuide.high])).filter((n) => n > 0) : DEFAULT_BUDGETS;
  const locationText = [d.suburb && d.suburb !== d.city ? d.suburb : null, d.city].filter(Boolean).join(", ") || d.address;
  const area = AREAS.find((a) => a.city === d.city);

  const stepError = (s: number): string | null => {
    if (s === 0) {
      if (!d.category) return "Choose what kind of job this is.";
      if (!d.title.trim()) return "Tap a job below or type a few words about it.";
    }
    if (s === 1 && !locationText) return "Choose your area so we can alert workers near you.";
    if (s === 2 && !d.when) return "Choose when you need it done.";
    return null;
  };

  const next = () => {
    const err = stepError(step);
    if (err) return setError(err);
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };
  const back = () => {
    setError(null);
    if (step === 0) router.back();
    else setStep((s) => s - 1);
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(null);
    setAddingPhoto(true);
    try {
      const { url } = await uploadFile(f, "job");
      set({ photos: [...d.photos, url] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload the photo. Please try again.");
    } finally {
      setAddingPhoto(false);
      e.target.value = "";
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) return setError("Your browser can't share your location. Choose your area instead.");
    setError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        set({ lat: pos.coords.latitude, lng: pos.coords.longitude, address: d.address || NEAR_ME });
        setLocating(false);
      },
      () => {
        setError("Couldn't get your location. Choose your area from the list instead.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 15000 }
    );
  };

  const pickCity = (city: string) => {
    const a = AREAS.find((x) => x.city === city);
    const gps = d.address === NEAR_ME && d.lat != null;
    set({ city, suburb: a && a.suburbs.length === 1 ? a.suburbs[0] : undefined, lat: gps ? d.lat : a?.lat, lng: gps ? d.lng : a?.lng });
  };

  const submit = async () => {
    for (let s = 0; s < STEPS.length; s++) {
      const err = stepError(s);
      if (err) {
        setStep(s);
        return setError(err);
      }
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.postJob({
        title: d.title.trim(),
        category: d.category,
        description: d.description.trim() || undefined,
        budget_min: d.budget ?? undefined,
        budget_max: d.budget ?? undefined,
        when_text: d.when,
        location: locationText || undefined,
        lat: d.lat ?? undefined,
        lng: d.lng ?? undefined,
        photos: d.photos.length ? d.photos : undefined,
        workers_needed: d.workers,
      });
      clearDraft();
      setPosted(res);
      setD(emptyDraft());
      setStep(0);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not post your job. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  /* ── Success ── */
  if (posted) {
    const n = posted.notified ?? 0;
    const shareUrl = `https://pocketjobs.co/j/${posted.job.id}`;
    const wa = `https://wa.me/?text=${encodeURIComponent(`I need help with "${posted.job.title}". Send me an offer on PocketJobs: ${shareUrl}`)}`;
    return (
      <div className="mx-auto max-w-xl py-6 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-pj-blue-50 text-pj-blue-600">
          <Icon name="check" className="h-11 w-11" strokeWidth={2} />
        </div>
        <h1 className="mt-5 font-display text-5xl font-extrabold uppercase leading-[.95] text-pj-slate-900">Your job is live!</h1>
        <p className="mx-auto mt-3 max-w-md text-lg text-pj-slate-600">
          {n > 0
            ? `We've alerted ${n} ${n === 1 ? "worker" : "workers"} in this trade. We'll tell you the moment an offer arrives.`
            : "We'll alert workers in this trade and tell you the moment an offer arrives."}
        </p>
        <div className="mt-8 grid gap-3">
          <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-full bg-pj-blue-600 px-6 py-4 font-semibold text-white hover:bg-pj-blue-700">
            Share on WhatsApp to get offers faster
          </a>
          <Link href={`/browse${posted.job.category ? `?category=${posted.job.category}` : ""}`} className="rounded-full border border-pj-blue-200 bg-white px-6 py-4 font-semibold text-pj-blue-700 hover:bg-pj-blue-50">
            Or book a worker now
          </Link>
          <Link href={`/jobs/${posted.job.id}`} className="px-6 py-3 font-semibold text-pj-blue-700 hover:underline">
            See my job and offers
          </Link>
        </div>
      </div>
    );
  }

  /* ── Steps ── */
  return (
    <div ref={top} className="mx-auto max-w-2xl scroll-mt-24">
      <div className="flex items-center gap-3">
        <button onClick={back} aria-label={step === 0 ? "Close" : "Back"} className="grid h-10 w-10 place-items-center rounded-full bg-white text-pj-slate-700 ring-1 ring-pj-slate-200 hover:bg-pj-slate-50">
          <Icon name="back" className="h-5 w-5" strokeWidth={2} />
        </button>
        <p className="text-sm font-bold text-pj-slate-500">
          Post a job · {step + 1} of {STEPS.length}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1.5 rounded-full ${i <= step ? "bg-pj-blue-600" : "bg-pj-slate-200"}`} />
        ))}
      </div>

      <div key={step} className="mt-7">
        {restored && step === 0 && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-pj-blue-50 px-4 py-3 text-sm text-pj-slate-700">
            <span>We kept your unfinished job.</span>
            <button
              type="button"
              className="font-bold text-pj-blue-700"
              onClick={() => {
                setD(emptyDraft());
                setRestored(false);
                clearDraft();
              }}
            >
              Start over
            </button>
          </div>
        )}

        {step === 0 && (
          <>
            <h1 className="font-display text-4xl font-extrabold uppercase leading-[.95] text-pj-slate-900 sm:text-5xl">What do you need done?</h1>
            <p className="mt-2 text-pj-slate-500">Pick the kind of job, then tap the one closest to yours.</p>
            <div className="mt-5 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {QUICK_CATEGORIES.filter((c) => c.slug).map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => set({ category: c.slug ?? undefined })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-4 text-sm font-semibold transition ${
                    d.category === c.slug ? "border-pj-blue-600 bg-pj-blue-50 text-pj-blue-700 ring-2 ring-pj-blue-600" : "border-pj-slate-200 bg-white text-pj-slate-700 hover:border-pj-blue-300"
                  }`}
                >
                  <Icon name={c.icon} className="h-7 w-7 text-pj-blue-600" />
                  {c.label}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <CategoryPicker categories={categories} value={d.category} onChange={(slug) => set({ category: slug })} placeholder="Something else? Search all 70 kinds of work" />
            </div>

            {d.category && (
              <>
                <span className={label}>{catName ? `${catName}: what exactly?` : "What exactly?"}</span>
                <div className="grid gap-2">
                  {templates.map((t) => (
                    <button key={t} type="button" className={row(d.title === t)} onClick={() => set({ title: t })}>
                      {t}
                    </button>
                  ))}
                </div>
                <span className={label}>Or say it in your own words</span>
                <input className={input} placeholder="e.g. Fix leaking kitchen tap" value={d.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} />
                <span className={label}>Anything the worker should know? (optional)</span>
                <textarea
                  className={input}
                  rows={3}
                  placeholder="Size of the job, tools needed, access to water or power…"
                  value={d.description}
                  maxLength={2000}
                  onChange={(e) => set({ description: e.target.value })}
                />
                <span className={label}>Add a photo (optional). Workers give better prices when they can see the job.</span>
                <div className="flex flex-wrap gap-2">
                  {d.photos.map((url, i) => (
                    <div key={url} className="relative h-20 w-20 rounded-xl bg-cover bg-center" style={{ backgroundImage: `url(${url})` }}>
                      <button
                        type="button"
                        aria-label="Remove photo"
                        onClick={() => set({ photos: d.photos.filter((_, idx) => idx !== i) })}
                        className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-red-500 text-xs text-white"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {d.photos.length < 6 && (
                    <button
                      type="button"
                      onClick={() => photoInput.current?.click()}
                      disabled={addingPhoto}
                      aria-label="Add a photo"
                      className="grid h-20 w-20 place-items-center rounded-xl border border-dashed border-pj-slate-300 bg-white text-pj-slate-400 hover:border-pj-blue-400"
                    >
                      {addingPhoto ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-pj-blue-600 border-t-transparent" /> : <Icon name="camera" />}
                    </button>
                  )}
                  <input ref={photoInput} type="file" accept="image/*" hidden onChange={onPhoto} />
                </div>
                <span className={label}>How many people do you need?</span>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 5, 10].map((n) => (
                    <button key={n} type="button" className={`${chip(d.workers === n)} min-w-14`} onClick={() => set({ workers: n })}>
                      {n}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="font-display text-4xl font-extrabold uppercase leading-[.95] text-pj-slate-900 sm:text-5xl">Where is the job?</h1>
            <p className="mt-2 text-pj-slate-500">Workers see your area only. Share the exact address in chat with the worker you hire.</p>
            <button
              type="button"
              onClick={useMyLocation}
              disabled={locating}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-pj-blue-200 bg-white px-4 py-3.5 font-semibold text-pj-blue-700 hover:bg-pj-blue-50"
            >
              <Icon name="pin" className="h-5 w-5" />
              {locating ? "Finding you…" : d.lat != null && d.address === NEAR_ME ? "Using my location ✓" : "Use my current location"}
            </button>
            <span className={label}>Town or city</span>
            <div className="flex flex-wrap gap-2">
              {AREAS.map((a) => (
                <button key={a.city} type="button" className={chip(d.city === a.city)} onClick={() => pickCity(a.city)}>
                  {a.city}
                </button>
              ))}
            </div>
            {area && area.suburbs.length > 1 && (
              <>
                <span className={label}>Suburb</span>
                <div className="flex flex-wrap gap-2">
                  {area.suburbs.map((s) => (
                    <button key={s} type="button" className={chip(d.suburb === s)} onClick={() => set({ suburb: s })}>
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}
            <span className={label}>Not listed? Type your area</span>
            <input
              className={input}
              placeholder="e.g. Marondera, Dombotombo"
              value={d.city ? "" : d.address === NEAR_ME ? "" : d.address}
              maxLength={200}
              onChange={(e) => set({ address: e.target.value, city: undefined, suburb: undefined, lat: null, lng: null })}
            />
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="font-display text-4xl font-extrabold uppercase leading-[.95] text-pj-slate-900 sm:text-5xl">When do you need it?</h1>
            <p className="mt-2 text-pj-slate-500">Workers who can make it will send you offers.</p>
            <div className="mt-5 grid gap-2">
              {WHEN_CHOICES.map((w) => (
                <button key={w} type="button" className={row(d.when === w)} onClick={() => set({ when: w })}>
                  {w}
                </button>
              ))}
            </div>
            <span className={label}>Or pick a date</span>
            <input type="date" min={new Date().toISOString().slice(0, 10)} aria-label="Pick a date" className={input} onChange={(e) => e.target.value && set({ when: fmtDate(e.target.value) })} />
            {d.when && !WHEN_CHOICES.includes(d.when) && (
              <p className="mt-2 text-pj-slate-500">
                Chosen: <strong className="text-pj-slate-900">{d.when}</strong>
              </p>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="font-display text-4xl font-extrabold uppercase leading-[.95] text-pj-slate-900 sm:text-5xl">What would you like to pay?</h1>
            <p className="mt-2 text-pj-slate-500">In US dollars. Workers can offer a different price, and you choose.</p>
            {shownGuide && (
              <div className="mt-4 rounded-2xl bg-pj-blue-50 px-4 py-3 text-pj-slate-700">
                Most people pay{" "}
                <strong>
                  ${shownGuide.low}–${shownGuide.high}
                </strong>{" "}
                for {catName ? catName.toLowerCase() : "this kind of"} jobs on PocketJobs.
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {budgetChips.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={chip(d.budget === n && !customBudget)}
                  onClick={() => {
                    setCustomBudget("");
                    set({ budget: n });
                  }}
                >
                  ${n}
                </button>
              ))}
              <button
                type="button"
                className={chip(d.budget === null)}
                onClick={() => {
                  setCustomBudget("");
                  set({ budget: null });
                }}
              >
                Let workers suggest
              </button>
            </div>
            <span className={label}>Or enter an amount</span>
            <input
              className={input}
              type="number"
              inputMode="decimal"
              placeholder="$"
              value={customBudget}
              onChange={(e) => {
                const v = e.target.value;
                setCustomBudget(v);
                const n = Number(v);
                set({ budget: v && Number.isFinite(n) && n > 0 ? n : undefined });
              }}
            />

            <span className={label}>Check your job</span>
            <div className="divide-y divide-pj-slate-100 rounded-2xl bg-white px-4 ring-1 ring-pj-slate-200">
              {[
                { k: "Job", v: d.title || "—", s: 0 },
                { k: "Type", v: catName ?? "—", s: 0 },
                { k: "Where", v: locationText || "—", s: 1 },
                { k: "When", v: d.when ?? "—", s: 2 },
                { k: "Budget", v: d.budget ? `$${d.budget}` : d.budget === null ? "Workers suggest" : "Not set", s: 3 },
                ...(d.workers > 1 ? [{ k: "People", v: String(d.workers), s: 0 }] : []),
              ].map((r) => (
                <div key={r.k} className="flex items-center justify-between gap-4 py-3.5">
                  <span className="text-pj-slate-500">{r.k}</span>
                  <span className="text-right font-semibold text-pj-slate-900">
                    {r.v}
                    {r.s !== 3 && (
                      <button type="button" onClick={() => setStep(r.s)} className="ml-3 text-sm font-semibold text-pj-blue-600 hover:underline" aria-label={`Change ${r.k}`}>
                        Change
                      </button>
                    )}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-5 grid gap-3 text-pj-slate-600">
              <p className="flex gap-3">
                <Icon name="cash" className="h-6 w-6 flex-none text-emerald-600" />
                Posting is free. You pay the worker in cash, only when the job is done.
              </p>
              <p className="flex gap-3">
                <Icon name="shield" className="h-6 w-6 flex-none text-emerald-600" />
                Compare offers, reviews and ID-verified badges before you hire anyone.
              </p>
            </div>
          </>
        )}

        {error && <p className="mt-5 font-semibold text-red-600">{error}</p>}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-8 bg-gradient-to-t from-pj-slate-50 via-pj-slate-50 to-transparent px-4 pb-5 pt-6 sm:mx-0 sm:px-0">
        {step < STEPS.length - 1 ? (
          <button onClick={next} className="w-full rounded-full bg-pj-blue-600 py-4 text-lg font-semibold text-white shadow-[0_12px_28px_-12px_rgba(37,99,235,.9)] hover:bg-pj-blue-700">
            Continue
          </button>
        ) : (
          <button onClick={submit} disabled={busy} className="w-full rounded-full bg-pj-blue-600 py-4 text-lg font-semibold text-white shadow-[0_12px_28px_-12px_rgba(37,99,235,.9)] hover:bg-pj-blue-700 disabled:opacity-60">
            {busy ? "Posting…" : "Post my job"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PostJobPage() {
  return (
    <Suspense>
      <PostJob />
    </Suspense>
  );
}
