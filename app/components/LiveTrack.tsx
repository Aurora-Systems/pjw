"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MapView from "./MapView";
import { Avatar } from "./ui";
import type { Booking } from "../lib/types";

/**
 * The client's live tracking view from the app redesign: a big map showing the worker and the job
 * address joined by a dashed line, with a sheet underneath giving the arrival estimate, the job's
 * progress and one-tap call / message. Light and dark map styles follow the app theme.
 */
const STEPS = ["confirmed", "on_the_way", "arrived", "in_progress"] as const;
const STEP_LABEL = ["Booked", "On the way", "Arrived", "Working"];
const HEADLINE: Record<string, (n: string) => string> = {
  confirmed: (n) => `${n} is booked`,
  on_the_way: (n) => `${n} is on the way`,
  arrived: (n) => `${n} has arrived`,
  in_progress: (n) => `${n} is working on it`,
};

const svg = (s: string) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(s)}`;
const WORKER_ICON = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill="#1A7FF5" fill-opacity=".22"/><circle cx="30" cy="30" r="17" fill="#1A7FF5" stroke="#fff" stroke-width="4"/><path d="M23 33.5v-4.6l2.2-4.4h7.5l3.1 4.4h1.2v4.6h-1.6a2.6 2.6 0 0 1-5.1 0h-2.8a2.6 2.6 0 0 1-5.1 0z" fill="#fff"/></svg>`
);
const HOME_ICON = svg(
  `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#fff" stroke="#1A7FF5" stroke-width="3"/><path d="M24 14.5 14.5 22.6h2.8V32h5v-6h3.4v6h5v-9.4h2.8z" fill="#0F172A"/></svg>`
);

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function ago(iso: string | null | undefined, now: number) {
  if (!iso) return null;
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  return m < 1 ? "just now" : m === 1 ? "1 min ago" : m < 60 ? `${m} min ago` : "over an hour ago";
}

export default function LiveTrack({
  booking,
  name,
  avatar,
  phone,
}: {
  booking: Booking;
  name: string;
  avatar?: string | null;
  phone?: string | null;
}) {
  const [dark, setDark] = useState(false);
  const [now, setNow] = useState(0);

  // Follow the app theme, and tick the "updated x min ago" clock.
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setDark(el.dataset.pjTheme === "dark");
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ["data-pj-theme"] });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the clock on mount
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      mo.disconnect();
      clearInterval(t);
    };
  }, []);

  const first = name.split(" ")[0] || "Your worker";
  const pro = booking.provider_lat != null && booking.provider_lng != null ? { lat: Number(booking.provider_lat), lng: Number(booking.provider_lng) } : null;
  const home = booking.lat != null && booking.lng != null ? { lat: Number(booking.lat), lng: Number(booking.lng) } : null;
  const step = Math.max(0, STEPS.indexOf(booking.status as (typeof STEPS)[number]));
  const enRoute = booking.status === "confirmed" || booking.status === "on_the_way";

  // Rough road estimate: straight line x1.35, city speed ~26 km/h.
  const dist = pro && home ? km(pro, home) * 1.35 : null;
  const mins = dist != null ? Math.max(1, Math.round((dist / 26) * 60)) : null;
  const updated = now ? ago(booking.provider_location_at, now) : null;

  const markers = [
    ...(pro ? [{ id: "pro", ...pro, title: first, icon: WORKER_ICON, iconSize: 60 }] : []),
    ...(home ? [{ id: "home", ...home, title: "Job address", icon: HOME_ICON, iconSize: 44 }] : []),
  ];
  const center = pro ?? home ?? { lat: -17.8292, lng: 31.0522 };

  return (
    <section className="pj-track -mx-4 -mt-8 mb-6 sm:mx-0 sm:mt-0">
      <div className="relative">
        <MapView center={center} markers={markers} zoom={14} height="min(46vh, 460px)" fit={markers.length > 1} line={enRoute && markers.length > 1} dark={dark} className="sm:rounded-[28px]" />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-3 p-4">
          <Link href="/dashboard" aria-label="Back" className="pj-track-chip pointer-events-auto grid h-11 w-11 flex-none place-items-center rounded-full">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <div className="pj-track-chip pointer-events-auto flex min-w-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold">
            <span className="pj-livedot" aria-hidden="true" />
            <span className="truncate">{(HEADLINE[booking.status] ?? ((n: string) => n))(first)}</span>
          </div>
        </div>
      </div>

      <div className="pj-track-sheet relative -mt-7 rounded-t-[28px] px-5 pb-5 pt-3 sm:mt-3 sm:rounded-[28px]">
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-pj-slate-200" aria-hidden="true" />

        <div className="flex items-end justify-between gap-3">
          <div>
            {enRoute && mins != null ? (
              <>
                <div className="text-sm text-pj-slate-500">Arriving in about</div>
                <div className="text-3xl font-extrabold tracking-tight text-pj-slate-900">
                  {mins} min
                </div>
              </>
            ) : (
              <div className="text-2xl font-extrabold tracking-tight text-pj-slate-900">{(HEADLINE[booking.status] ?? ((n: string) => n))(first)}</div>
            )}
            <div className="mt-0.5 text-sm text-pj-slate-500">
              {!pro
                ? `Live location shows once ${first} sets off`
                : [dist != null && enRoute ? `${dist.toFixed(1)} km away` : null, updated ? `updated ${updated}` : null].filter(Boolean).join(" · ")}
            </div>
          </div>
          {booking.scheduled_at && (
            <div className="text-right text-sm">
              <div className="text-pj-slate-500">Booked for</div>
              <div className="font-bold text-pj-slate-900">
                {new Date(booking.scheduled_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {STEP_LABEL.map((l, i) => (
            <div key={l}>
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-pj-blue-600" : "bg-pj-slate-200"}`} />
              <div className={`mt-1.5 text-[11px] font-semibold ${i <= step ? "text-pj-slate-900" : "text-pj-slate-400"}`}>{l}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-pj-slate-50 p-3">
          <Avatar name={name} src={avatar ?? null} size={48} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold text-pj-slate-900">{name}</div>
            <div className="truncate text-sm text-pj-slate-500">{booking.job_title || booking.service}</div>
          </div>
          <Link href="/messages" aria-label={`Message ${first}`} className="grid h-11 w-11 place-items-center rounded-full bg-white text-pj-blue-600 ring-1 ring-pj-slate-200">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3.6c-5 0-9 3.4-9 7.6 0 2.3 1.2 4.3 3.1 5.7l-.8 3.6 4-1.9c.9.2 1.8.3 2.7.3 5 0 9-3.4 9-7.7S17 3.6 12 3.6Z" />
            </svg>
          </Link>
          {phone && (
            <a href={`tel:${phone}`} aria-label={`Call ${first}`} className="grid h-11 w-11 place-items-center rounded-full bg-pj-blue-600 text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />
              </svg>
            </a>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="truncate text-pj-slate-500">{booking.address ?? ""}</span>
          <Link href="/sos" className="flex-none font-semibold text-[#E5383B]">
            Feel unsafe? SOS
          </Link>
        </div>
      </div>
    </section>
  );
}
