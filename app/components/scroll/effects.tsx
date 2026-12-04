"use client";

import Link from "next/link";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { useScrollProgress } from "./useScrollProgress";
import "./scroll.css";

const v = (o: Record<string, string | number>) => o as CSSProperties;

function Spark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0c.6 6.3 5.7 11.4 12 12-6.3.6-11.4 5.7-12 12-.6-6.3-5.7-11.4-12-12C6.3 11.4 11.4 6.3 12 0z" />
    </svg>
  );
}

/* ── 5. Sideways text: big rows of words that slide left/right as you scroll ── */
export function SidewaysText({ rows, className = "" }: { rows: string[][]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgress(ref, "through", { still: 0.5 });
  return (
    <div ref={ref} className={`pjs-side font-display font-extrabold uppercase leading-[1.05] ${className}`} aria-hidden="true">
      {rows.map((row, r) => (
        <div key={r} className="pjs-side-row">
          {[...row, ...row].map((w, i) => (
            <span key={i} className="pjs-side-item">
              <span className="pjs-side-word">{w}</span>
              <Spark />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ── 2. Pinned heading: the heading stays put while the content beside it scrolls, and its words
      light up one by one ── */
export function PinnedHeading({
  eyebrow,
  title,
  intro,
  children,
  id,
}: {
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  useScrollProgress(ref, "through", { still: 1 });
  const words = title.split(" ");
  return (
    <section ref={ref} id={id} className="relative bg-white py-20 lg:py-28">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-16">
        <div className="lg:sticky lg:top-28 self-start">
          {eyebrow && <p className="text-sm font-bold uppercase tracking-[.18em] text-pj-blue-600">{eyebrow}</p>}
          <h2 className="mt-3 font-display text-[46px] sm:text-6xl lg:text-7xl font-extrabold uppercase leading-[.92] text-pj-slate-900">
            {words.map((w, i) => (
              <span key={i} className="pjs-pin-word" style={v({ "--i": i, "--n": words.length })}>
                {w}{" "}
              </span>
            ))}
          </h2>
          {intro && <div className="mt-5 text-lg text-pj-slate-500 leading-relaxed max-w-md">{intro}</div>}
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

/* ── 3. 3D card zoom: a tilted photo card that straightens and grows to fill the screen ── */
export function CardZoom3D({ img, alt, children }: { img: string; alt: string; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgress(ref, "pin", { still: 1 });
  return (
    <div ref={ref} className="pjs-zoom bg-white">
      <div className="pjs-zoom-stage">
        <div className="pjs-zoom-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt={alt} loading="lazy" decoding="async" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1A55]/85 via-[#0B1A55]/25 to-transparent" />
          <div className="pjs-zoom-copy absolute inset-x-0 bottom-0 px-6 pb-14 sm:pb-20 text-center text-white">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ── 6. Card arc carousel: cards ride round a big wheel as you scroll ── */
export type ArcItem = { href: string; img: string; kicker: string; title: string; meta?: string };
export function ArcCarousel({ items, heading }: { items: ArcItem[]; heading: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgress(ref, "pin", { still: 0 });
  return (
    <div ref={ref} className="pjs-arc bg-[#EEF4FF]" style={v({ "--n": items.length })}>
      <div className="pjs-arc-stage">
        <div className="relative z-10 pt-24 sm:pt-28 px-4 text-center">{heading}</div>
        <div className="pjs-arc-pivot">
          {items.map((it, i) => (
            <Link
              key={it.href}
              href={it.href}
              className="pjs-arc-card group block overflow-hidden rounded-[24px] bg-white shadow-[0_24px_60px_-28px_rgba(11,26,85,.55)] ring-1 ring-black/5"
              style={v({ "--i": i })}
            >
              <div className="aspect-[4/3] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.img} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              </div>
              <div className="p-4 sm:p-5 text-left">
                <p className="text-xs font-bold uppercase tracking-wider text-pj-blue-600">{it.kicker}</p>
                <p className="mt-1.5 text-[15px] sm:text-lg font-bold leading-snug text-pj-slate-900">{it.title}</p>
                {it.meta && <p className="mt-2 text-sm text-pj-slate-500">{it.meta}</p>}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── 9. Focus-frame slider: a strip of photos slides through a fixed bracket frame; the one in
      the frame is sharp and in colour, the rest fade back ── */
export type FocusItem = { img: string; label: string; href?: string };
export function FocusFrameSlider({ items, heading }: { items: FocusItem[]; heading: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLAnchorElement>(null);
  const last = useRef(-1);

  const onFrame = (p: number) => {
    const s = strip.current;
    if (!s) return;
    const kids = Array.from(s.children) as HTMLElement[];
    if (!kids.length) return;
    const first = kids[0].offsetLeft + kids[0].offsetWidth / 2;
    const lastC = kids[kids.length - 1].offsetLeft + kids[kids.length - 1].offsetWidth / 2;
    const at = first + (lastC - first) * p;
    const mid = (s.parentElement?.clientWidth ?? window.innerWidth) / 2;
    s.style.transform = `translate3d(${mid - at}px,0,0)`;
    let best = 0;
    let bestD = Infinity;
    kids.forEach((k, i) => {
      const c = k.offsetLeft + k.offsetWidth / 2;
      const d = Math.abs(c - at) / (k.offsetWidth + 28);
      if (d < bestD) [best, bestD] = [i, d];
      k.style.transform = `scale(${1 - Math.min(d, 1) * 0.16})`;
      k.style.filter = `grayscale(${Math.min(d, 1)}) brightness(${1 - Math.min(d, 1) * 0.25})`;
    });
    if (best !== last.current && caption.current) {
      last.current = best;
      caption.current.textContent = items[best].label;
      caption.current.href = items[best].href ?? "#";
    }
  };

  useScrollProgress(ref, "pin", { still: 0.5, onFrame });
  return (
    <div ref={ref} className="pjs-focus bg-[#0B1A55] text-white" style={v({ "--n": items.length })}>
      <div className="pjs-focus-stage">
        <div className="relative z-10 px-4 text-center mb-8 sm:mb-10">{heading}</div>
        <div className="relative">
          <div ref={strip} className="pjs-focus-strip">
            {items.map((it) => (
              <div key={it.img} className="pjs-focus-item">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.img} alt={it.label} loading="lazy" decoding="async" />
              </div>
            ))}
          </div>
          <div className="pjs-focus-frame" aria-hidden="true"><i /><i /><i /><i /></div>
        </div>
        <div className="mt-8 text-center">
          <a ref={caption} href={items[0]?.href ?? "#"} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 font-display text-2xl font-bold uppercase tracking-wide ring-1 ring-white/25 hover:bg-white/20">
            {items[0]?.label}
          </a>
        </div>
      </div>
    </div>
  );
}
