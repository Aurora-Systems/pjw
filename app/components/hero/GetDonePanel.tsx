"use client";

import Link from "next/link";
import DeskCrew from "../crew/DeskCrew";
import type { HomeStats } from "../../lib/homeStats";
import { roundDown } from "../../lib/roundDown";
import "./hero.css";

const STARS: [number, number, number, number][] = [
  // left %, top %, size px, delay s
  [6, 30, 22, 0], [9, 44, 12, 0.6], [4, 58, 16, 1.2], [12, 66, 10, 0.3], [16, 36, 9, 1.8],
  [90, 28, 24, 0.9], [94, 42, 12, 0.2], [87, 52, 16, 1.5], [96, 60, 10, 0.7], [83, 34, 9, 2.1],
];

function Star({ s }: { s: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0c.6 6.3 5.7 11.4 12 12-6.3.6-11.4 5.7-12 12-.6-6.3-5.7-11.4-12-12C6.3 11.4 11.4 6.3 12 0z" />
    </svg>
  );
}

/**
 * "Get any job done": the big navy panel under the hero. Arched headline, the cartoon tool crew
 * (eyes follow the cursor, hop when you pass under them), the two ways in (hire / earn) and a trust
 * row of real, rounded-down numbers from the database (hidden when they can't be read).
 */
export default function GetDonePanel({ stats }: { stats: HomeStats | null }) {
  const trust = stats
    ? [
        { icon: "people", text: `${roundDown(Math.max(stats.people, 1000))} people` },
        { icon: "tools", text: `${roundDown(stats.workers)} workers` },
        { icon: "jobs", text: `${roundDown(stats.jobs)} jobs posted` },
      ].filter((t) => t.text !== "0 people" && t.text !== "0 workers" && t.text !== "0 jobs posted")
    : [];

  return (
    <section aria-labelledby="getdone-title" className="px-3 sm:px-6 lg:px-8 pt-5 pb-3 bg-white">
      <div className="relative max-w-[920px] mx-auto overflow-hidden rounded-[24px] bg-[#0B1A55] px-5 pt-5 pb-5 sm:pt-6 text-center">
        {STARS.map(([l, t, s, d], i) => (
          <span key={i} className="pjg-sparkle hidden sm:block" style={{ left: `${l}%`, top: `${t}%`, animationDelay: `${d}s` }}>
            <Star s={s} />
          </span>
        ))}

        <h2 id="getdone-title" className="sr-only">Get any job done</h2>
        <svg viewBox="0 0 1000 400" className="relative mx-auto w-full max-w-[300px] sm:max-w-[420px]" aria-hidden="true">
          <defs>
            <path id="pjg-arc1" d="M 70 290 Q 500 30 930 290" />
            <path id="pjg-arc2" d="M 270 385 Q 500 285 730 385" />
          </defs>
          <text fill="#fff" fontWeight="800" fontSize="150" letterSpacing="-2">
            <textPath href="#pjg-arc1" startOffset="50%" textAnchor="middle" textLength="880" lengthAdjust="spacingAndGlyphs">
              GET ANY JOB
            </textPath>
          </text>
          <text fill="#60A5FA" fontWeight="800" fontSize="140" letterSpacing="-2">
            <textPath href="#pjg-arc2" startOffset="50%" textAnchor="middle" textLength="440" lengthAdjust="spacingAndGlyphs">
              DONE
            </textPath>
          </text>
        </svg>

        <div className="relative mx-auto -mt-2 w-full max-w-[240px] sm:max-w-[290px]">
          <DeskCrew />
        </div>

        <p className="relative mt-2 text-base sm:text-lg font-semibold text-white">
          Post any job. Pick the best person. Get it done.
        </p>

        <div className="relative mt-4 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-4">
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-3 min-h-11 w-full sm:w-auto rounded-full bg-pj-blue-600 px-6 text-base font-semibold text-white shadow-[0_12px_28px_-12px_rgba(37,99,235,.9)] transition hover:bg-pj-blue-500"
          >
            Post your job for free
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
          <Link
            href="/jobs-in-zimbabwe"
            className="inline-flex items-center justify-center min-h-11 w-full sm:w-auto rounded-full bg-[#EFF6FF] px-6 text-base font-semibold text-pj-blue-700 transition hover:bg-white"
          >
            Earn money as a worker
          </Link>
        </div>

        <ul className="relative mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-semibold text-white">
          {trust.map((t) => (
            <li key={t.icon} className="inline-flex items-center gap-2">
              <TrustIcon kind={t.icon} />
              {t.text}
            </li>
          ))}
          <li className="inline-flex items-center gap-2">
            <TrustIcon kind="cash" />
            Pay in cash when it&apos;s done
          </li>
          <li className="inline-flex items-center gap-2">
            <TrustIcon kind="free" />
            Free to post
          </li>
        </ul>
      </div>
    </section>
  );
}

function TrustIcon({ kind }: { kind: string }) {
  const p = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (kind) {
    case "people":
      return <svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></svg>;
    case "tools":
      return <svg {...p}><path d="M14.7 6.3a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.7-7.7z" /><path d="M5 3l3 3-2 2-3-3" /></svg>;
    case "jobs":
      return <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>;
    case "cash":
      return <svg {...p}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></svg>;
    default:
      return <svg {...p}><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.8 5.8 21.1l1.4-7L2 9.3l7-.8z" /></svg>;
  }
}
