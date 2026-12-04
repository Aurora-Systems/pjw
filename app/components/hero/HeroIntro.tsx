import type { ReactNode } from "react";
import HeroReel from "./HeroReel";
import "./hero.css";

export const HERO_PHOTO = "https://cdn.pocketjobs.co/web_assets/20668.jpg";

/**
 * Home hero with a cinematic first-visit intro (see hero.css): the PocketJobs logo pulls together
 * on brand blue, a strip of a real photo wipes across and opens to full screen, splitting the logo,
 * then the white card grows with the headline and search. `children` is the card content.
 */
export default function HeroIntro({ children }: { children: ReactNode }) {
  return (
    <section id="pjh-hero" className="pjh flex items-center justify-center px-4 pt-24 pb-12 sm:pt-28">
      <div className="pjh-photo" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={HERO_PHOTO} alt="" fetchPriority="high" decoding="async" />
        <HeroReel />
      </div>

      <div className="pjh-logo" aria-hidden="true">
        {(["pjh-top", "pjh-bot"] as const).map((half) => (
          <div key={half} className={half}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pocket_jobs_logo.png" alt="" />
            <span className="pjh-a">Pocket</span>
            <span className="pjh-b">Jobs</span>
          </div>
        ))}
      </div>

      <span className="pjh-corner left-6 top-6">Zimbabwe</span>
      <span className="pjh-corner right-6 top-6">Hire · Work</span>
      <span className="pjh-corner left-6 bottom-6">Est. Marondera</span>
      <span className="pjh-corner right-6 bottom-6">Free to post</span>

      <div className="pjh-card w-full max-w-[640px] bg-white px-6 py-8 sm:px-10 sm:py-10 shadow-[0_30px_80px_-30px_rgba(15,23,42,.55)]">
        <div className="pjh-in text-center">{children}</div>
      </div>
    </section>
  );
}
