"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";

/**
 * First-run walkthrough for the signed-in app: the screen dims, a spotlight cuts out the real
 * button being talked about (a nav tab, the theme switch, the help buddy) and a tip card sits
 * beside it. Steps with no target, or whose target is hidden on this screen size, show the card
 * in the middle instead, so the tour never points at nothing.
 *
 * Role-aware and remembered per role in localStorage. Anything can replay it by dispatching
 * `window.dispatchEvent(new Event("pj:tour"))` (the help buddy does), and anything can point at a
 * single element with `pj:spotlight` (detail: { target, title, body }).
 */

export type TourStep = { target?: string; title: string; body: string };

const CUSTOMER_STEPS: TourStep[] = [
  { title: "Welcome to PocketJobs", body: "Here's a 30-second look around so you know where everything is. You can skip at any time." },
  { target: "nav:/post-job", title: "Post a job", body: "Tell us what you need done. It's free, and workers nearby send you offers, usually within minutes." },
  { target: "nav:/browse", title: "Or pick someone yourself", body: "Browse verified workers by trade, rating and price, and book one directly." },
  { target: "nav:/jobs", title: "Your jobs and offers", body: "Every job you post lives here. Open one to compare offers and hire the best person." },
  { target: "nav:/bookings", title: "Track the work", body: "Once you hire, follow along live: confirmed, on the way, arrived, working, done." },
  { target: "nav:/messages", title: "Chat in the app", body: "Talk to your worker here. Keeping it in PocketJobs leaves a record if anything goes wrong." },
  { target: "nav:/account", title: "Your account", body: "Your details, addresses and settings. You can also switch to earning money as a worker here." },
  { target: "help", title: "Stuck? Ask me", body: "Tap Help any time and type what you want to do, like \"post a job\". I'll take you there or do it with you." },
];

const PROVIDER_STEPS: TourStep[] = [
  { title: "Welcome to PocketJobs", body: "Here's a 30-second look around so you know where to find work. You can skip at any time." },
  { target: "nav:/work", title: "Find work", body: "Every open job near you. Filter by your trade, open one and send an offer. Offers are free." },
  { target: "nav:/my-bids", title: "Your offers", body: "See which offers are waiting, accepted or declined. Clients usually decide within a day." },
  { target: "nav:/schedule", title: "Your schedule", body: "Jobs you win show up here. Update the status as you go so the client can follow along." },
  { target: "nav:/earnings", title: "Your wallet", body: "Your first 3 jobs are fee-free. After that, the small commission comes out of your wallet. Clients pay you in cash." },
  { target: "nav:/messages", title: "Messages", body: "Talk to clients here. Keeping it in the app protects you if a job is ever disputed." },
  { target: "nav:/profile", title: "Your profile", body: "Add a photo, your services and past work, and verify your ID. Complete profiles win much more work." },
  { target: "help", title: "Stuck? Ask me", body: "Tap Help any time and type what you want to do, like \"find cleaning jobs\". I'll take you there." },
];

export const tourSteps = (role: string) => (role === "provider" ? PROVIDER_STEPS : CUSTOMER_STEPS);

/** The visible element for a target (the desktop and phone navs both carry the same data-tour). */
function findTarget(target?: string): HTMLElement | null {
  if (!target) return null;
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

type Box = { x: number; y: number; w: number; h: number };
const PAD = 8;
const CARD_W = 340;

export default function OnboardingTour({ role }: { role: string }) {
  const isProvider = role === "provider";
  const toured = role === "provider" || role === "customer";
  const key = `pj_tour_seen_${isProvider ? "provider" : "customer"}`;
  const [steps, setSteps] = useState<TourStep[]>(() => tourSteps(role));
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [vw, setVw] = useState(0);
  const [vh, setVh] = useState(0);

  // First visit: open once the page has painted, so the nav exists to point at.
  useEffect(() => {
    if (!toured) return;
    let seen = true;
    try {
      seen = Boolean(window.localStorage.getItem(key));
    } catch {
      /* private browsing: skip the tour rather than break the app */
    }
    if (seen) return;
    const t = setTimeout(() => {
      setSteps(tourSteps(role));
      setI(0);
      setOpen(true);
    }, 600);
    return () => clearTimeout(t);
  }, [key, role, toured]);

  // Replay on demand, or spotlight a single thing (used by the help buddy).
  useEffect(() => {
    const replay = () => {
      setSteps(tourSteps(role));
      setI(0);
      setOpen(true);
    };
    const one = (e: Event) => {
      const d = (e as CustomEvent<TourStep>).detail;
      if (!d) return;
      setSteps([d]);
      setI(0);
      setOpen(true);
    };
    window.addEventListener("pj:tour", replay);
    window.addEventListener("pj:spotlight", one);
    return () => {
      window.removeEventListener("pj:tour", replay);
      window.removeEventListener("pj:spotlight", one);
    };
  }, [role]);

  const finish = useCallback(() => {
    setOpen(false);
    if (steps.length > 1) {
      try {
        window.localStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
    }
  }, [key, steps.length]);

  const step = open ? steps[i] : undefined;

  // Measure the target; follow it through resizes and scrolls.
  useLayoutEffect(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (el) el.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    const measure = () => {
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      const t = findTarget(step.target);
      if (!t) return setBox(null);
      const r = t.getBoundingClientRect();
      setBox({ x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 });
    };
    measure();
    const late = setTimeout(measure, 350); // after the smooth scroll settles
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(late);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, steps.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, finish, steps.length]);

  if (!step) return null;
  const last = i === steps.length - 1;
  const single = steps.length === 1;

  // Card placement: under the target if there's room, otherwise above; centred when no target.
  const cardW = Math.min(CARD_W, vw - 24);
  let cardStyle: React.CSSProperties;
  let arrow: { left: number; up: boolean } | null = null;
  if (box && vw) {
    const below = box.y + box.h + 14;
    const up = below + 220 < vh;
    const left = Math.max(12, Math.min(box.x + box.w / 2 - cardW / 2, vw - cardW - 12));
    cardStyle = up ? { top: below, left, width: cardW } : { bottom: vh - box.y + 14, left, width: cardW };
    arrow = { left: Math.max(18, Math.min(box.x + box.w / 2 - left, cardW - 18)), up };
  } else {
    cardStyle = { top: "50%", left: "50%", width: cardW, transform: "translate(-50%, -50%)" };
  }

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label={single ? step.title : "Getting started"}>
      {/* The dimmer, with a hole where the target is. A click outside does nothing, so a stray tap
          doesn't end the tour; Skip and the close button do. */}
      {box ? (
        <div
          className="pj-tour-hole absolute rounded-2xl transition-all duration-300 ease-out"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h, boxShadow: "0 0 0 9999px rgba(8,15,45,.68)" }}
        >
          <span className="absolute inset-0 rounded-2xl ring-2 ring-pj-blue-400 animate-pulse" />
        </div>
      ) : (
        <div className="absolute inset-0 bg-[rgba(8,15,45,.68)] backdrop-blur-[2px]" />
      )}

      <div className="absolute rounded-3xl bg-white p-5 shadow-2xl transition-all duration-300 ease-out" style={cardStyle}>
        {arrow && (
          <span
            className="absolute h-4 w-4 rotate-45 bg-white"
            style={arrow.up ? { top: -7, left: arrow.left - 8 } : { bottom: -7, left: arrow.left - 8 }}
            aria-hidden="true"
          />
        )}
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-bold tracking-tight text-pj-slate-900">{step.title}</h2>
            <button
              onClick={finish}
              aria-label="Close"
              className="-mr-1 -mt-1 grid h-8 w-8 flex-none place-items-center rounded-full bg-pj-slate-100 text-pj-slate-500 hover:bg-pj-slate-200"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="mt-1.5 text-[15px] leading-relaxed text-pj-slate-600">{step.body}</p>

          <div className="mt-4 flex items-center gap-3">
            {!single && (
              <span className="text-xs font-semibold text-pj-slate-400">
                {i + 1} of {steps.length}
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              {!single && i > 0 && (
                <button onClick={() => setI(i - 1)} className="rounded-full px-4 py-2 text-sm font-semibold text-pj-slate-600 hover:bg-pj-slate-100">
                  Back
                </button>
              )}
              {!single && !last && i === 0 && (
                <button onClick={finish} className="rounded-full px-4 py-2 text-sm font-semibold text-pj-slate-500 hover:bg-pj-slate-100">
                  Skip
                </button>
              )}
              <button
                onClick={() => (last ? finish() : setI(i + 1))}
                className="rounded-full bg-pj-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-pj-blue-700"
              >
                {single ? "Got it" : last ? "Done" : i === 0 ? "Show me" : "Next"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
