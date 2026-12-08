"use client";

import { FestiveHeader } from "./festive/Festive";
import Link from "next/link";
import { Avatar } from "./ui";
import Icon from "./Icon";

/**
 * Shared pieces of the app redesign used by both the client and the worker side: the blue sky
 * header (avatar, location, SOS), the search glyph and the real trade photos.
 */

/** Trades that have a real photo in public/trades. */
export const TRADE_PHOTOS: { slug: string; label: string }[] = [
  { slug: "plumbing", label: "Plumbing" },
  { slug: "electrical", label: "Electrical" },
  { slug: "cleaning", label: "Cleaning" },
  { slug: "gardening", label: "Garden" },
  { slug: "moving", label: "Moving" },
  { slug: "hair-styling", label: "Barber" },
  { slug: "handyman", label: "Handyman" },
];
const HAS_PHOTO = new Set(TRADE_PHOTOS.map((t) => t.slug));

/** The photo for a trade, or null when there isn't one. */
export function tradePhoto(slug?: string | null, hero = false): string | null {
  if (!slug || !HAS_PHOTO.has(slug)) return null;
  if (hero && slug === "plumbing") return "/trades/hero-plumbing.jpg";
  return `/trades/${slug}.jpg`;
}

export function SearchGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </svg>
  );
}

/** A round trade photo, or a blue briefcase when the trade has no photo. */
export function TradeThumb({ slug, size = 46, className = "rounded-2xl" }: { slug?: string | null; size?: number; className?: string }) {
  const src = tradePhoto(slug);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- small local photo
    return <img src={src} alt="" width={size} height={size} className={`flex-none object-cover ${className}`} style={{ width: size, height: size }} />;
  }
  return (
    <span className={`grid flex-none place-items-center bg-pj-blue-50 text-pj-blue-600 ${className}`} style={{ width: size, height: size }}>
      <Icon name="briefcase" className="h-1/2 w-1/2" />
    </span>
  );
}

/**
 * The blue header. Runs to the screen edges on phones and becomes a rounded banner on wider screens.
 * `locationHref` makes the location tappable (e.g. to live tracking when a job is active).
 */
export function SkyHeader({
  name,
  avatar,
  city,
  locationLabel = "My location",
  locationHref,
  live = false,
  accountHref = "/account",
  children,
}: {
  name: string;
  avatar?: string | null;
  city?: string | null;
  locationLabel?: string;
  locationHref?: string;
  live?: boolean;
  accountHref?: string;
  children?: React.ReactNode;
}) {
  const loc = (
    <>
      <div className="text-xs opacity-90">{locationLabel}</div>
      <div className="flex items-center justify-center gap-1 text-[15px] font-bold lg:justify-start">
        <Icon name="pin" className="h-4 w-4 flex-none" />
        <span className="truncate">{city || "Harare"}</span>
        {live && <span className="pj-livedot ml-1" aria-hidden="true" />}
      </div>
    </>
  );
  return (
    <section className="pj-sky pjx-host -mx-4 -mt-8 px-4 pb-5 pt-5 sm:mx-0 sm:mt-0 sm:rounded-[32px] sm:px-6 sm:pt-6 lg:px-10 lg:pb-9 lg:pt-8">
      <FestiveHeader swags={16} />
      <div className="flex items-center gap-3">
        <Link href={accountHref} aria-label="Your account" className="rounded-full ring-2 ring-white/70">
          <Avatar name={name} src={avatar ?? null} size={46} />
        </Link>
        {locationHref ? (
          <Link href={locationHref} className="min-w-0 flex-1 rounded-2xl px-2 py-1 text-center text-white transition hover:bg-white/10 lg:text-left">
            {loc}
          </Link>
        ) : (
          <div className="min-w-0 flex-1 px-2 py-1 text-center text-white lg:text-left">{loc}</div>
        )}
        <Link href="/sos" className="pj-sos" aria-label="Emergency SOS">
          SOS
        </Link>
      </div>
      {children}
    </section>
  );
}
