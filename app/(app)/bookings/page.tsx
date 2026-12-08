"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth-context";
import { uploadFile } from "../../lib/upload";
import { Loading, inputClass } from "../../components/ui";
import Button from "../../components/Button";
import MapView from "../../components/MapView";
import { FestiveTitle } from "../../components/festive/Festive";
import type { Booking, BookingStatus } from "../../lib/types";

const FLOW: BookingStatus[] = ["confirmed", "on_the_way", "arrived", "in_progress", "completed"];
const TRACKABLE = ["confirmed", "on_the_way", "arrived", "in_progress"];
const NEXT_LABEL: Record<string, string> = {
  confirmed: "Mark on the way",
  on_the_way: "Mark arrived",
  arrived: "Start work",
  in_progress: "Mark complete",
};

const STATUS_WORD: Record<string, string> = {
  pending: "Waiting to confirm",
  confirmed: "Confirmed",
  on_the_way: "On the way",
  arrived: "Arrived",
  in_progress: "Working on it",
  completed: "Done",
  cancelled: "Cancelled",
};

function whenParts(b: Booking) {
  const d = new Date(b.scheduled_at || b.created_at);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  return {
    top: isToday ? "Today" : d.toLocaleDateString("en-GB", { weekday: "short" }),
    day: d.getDate(),
    mon: d.toLocaleDateString("en-GB", { month: "short" }),
    time: b.scheduled_at ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : null,
  };
}

const AV = ["#0EA5E9", "#059669", "#7C3AED", "#D97706", "#2563EB", "#DB2777"];
function Dot({ name }: { name: string }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const p = name.trim().split(/\s+/);
  const ini = ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
  return (
    <span className="grid h-6 w-6 flex-none place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: AV[h % AV.length] }}>
      {ini}
    </span>
  );
}

/**
 * Bookings, as in the app redesign: Upcoming and Past, each booking a card with its date, the
 * person, a live status and a progress bar, then Message and Track. Past offers "Book again".
 */
export default function BookingsPage() {
  const { user } = useAuth();
  const isProvider = user?.role === "provider";
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<Booking | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");

  const load = async () => {
    try {
      const { bookings } = await api.bookings();
      setBookings(bookings);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  // Only the provider drives progress (the server enforces this too — a customer PATCH is 403).
  const advance = async (b: Booking) => {
    const next = FLOW[Math.min(FLOW.indexOf(b.status) + 1, FLOW.length - 1)];
    setBusy(b.id);
    setErr(null);
    try {
      const { booking } = await api.updateBooking(b.id, next);
      setBookings((cur) => cur.map((x) => (x.id === b.id ? booking : x)));
      if (next === "completed") setReviewing(booking);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Could not update the job.");
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <Loading />;

  const done = (b: Booking) => b.status === "completed" || b.status === "cancelled";
  const upcoming = bookings.filter((b) => !done(b));
  const past = bookings.filter(done);
  const list = tab === "upcoming" ? upcoming : past;
  const again = !isProvider ? past.find((b) => b.status === "completed") : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-extrabold tracking-tight text-pj-slate-900">
        <span className="relative">
          My bookings
          <FestiveTitle />
        </span>
      </h1>

      <div className="mt-4 grid grid-cols-2 rounded-full bg-pj-slate-100 p-1">
        {(["upcoming", "past"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full py-2.5 text-sm font-bold transition ${tab === t ? "bg-white text-pj-slate-900 shadow-sm" : "text-pj-slate-500"}`}
          >
            {t === "upcoming" ? `Upcoming (${upcoming.length})` : `Past (${past.length})`}
          </button>
        ))}
      </div>

      {err && <p className="mt-4 text-sm text-red-600">{err}</p>}

      {list.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-pj-slate-200 bg-white p-8 text-center">
          <div className="text-lg font-bold text-pj-slate-900">{tab === "upcoming" ? "Nothing booked right now" : "No past bookings yet"}</div>
          <p className="mt-1 text-sm text-pj-slate-500">
            {isProvider ? "Jobs you win show up here." : "Post a job and hire someone; you can follow the work here."}
          </p>
          {!isProvider && tab === "upcoming" && (
            <Link href="/post-job" className="mt-4 inline-block rounded-full bg-pj-blue-600 px-5 py-2.5 text-sm font-semibold text-white">
              Post a job
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {list.map((b) => {
            const w = whenParts(b);
            const step = FLOW.indexOf(b.status);
            const live = b.status === "on_the_way" || b.status === "arrived" || b.status === "in_progress";
            return (
              <div key={b.id} className="rounded-3xl border border-pj-slate-200 bg-white p-4">
                <div className="flex gap-4">
                  <div className="flex w-14 flex-none flex-col items-center justify-center rounded-2xl bg-pj-blue-50 py-2 text-pj-blue-700">
                    <span className="text-[10px] font-bold uppercase tracking-wide">{w.top}</span>
                    <span className="text-2xl font-extrabold leading-none">{w.day}</span>
                    <span className="text-[10px] font-bold uppercase">{w.mon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/bookings/${b.id}`} className="font-bold leading-snug text-pj-slate-900 hover:text-pj-blue-600">
                        {b.service}
                      </Link>
                      {b.total && <span className="flex-none font-extrabold text-pj-slate-900">${Number(b.total)}</span>}
                    </div>
                    {b.counterparty_name && (
                      <div className="mt-1 flex items-center gap-1.5 text-sm text-pj-slate-500">
                        <Dot name={b.counterparty_name} />
                        {b.counterparty_name}
                      </div>
                    )}
                    <span
                      className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-bold ${
                        b.status === "cancelled"
                          ? "bg-pj-slate-100 text-pj-slate-500"
                          : b.status === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : live
                              ? "bg-amber-50 text-amber-700"
                              : "bg-pj-blue-50 text-pj-blue-700"
                      }`}
                    >
                      {STATUS_WORD[b.status] ?? b.status.replace(/_/g, " ")}
                      {b.status === "confirmed" && w.time ? ` · ${w.time}` : ""}
                    </span>
                    {b.status !== "cancelled" && (
                      <div className="mt-3 flex gap-1">
                        {FLOW.slice(1).map((s, i) => (
                          <div key={s} className={`h-1.5 flex-1 rounded-full ${i < step ? "bg-pj-blue-600" : "bg-pj-slate-200"}`} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {TRACKABLE.includes(b.status) && b.provider_lat != null && b.provider_lng != null && (
                  <div className="mt-3 overflow-hidden rounded-2xl">
                    <MapView
                      height={180}
                      center={{ lat: Number(b.provider_lat), lng: Number(b.provider_lng) }}
                      markers={[
                        { id: "pro", lat: Number(b.provider_lat), lng: Number(b.provider_lng), title: `${b.counterparty_name} is here` },
                        ...(b.lat != null && b.lng != null ? [{ id: "you", lat: Number(b.lat), lng: Number(b.lng), title: "Your location" }] : []),
                      ]}
                    />
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link href="/messages" className="rounded-full border border-pj-slate-200 py-2.5 text-center text-sm font-bold text-pj-slate-800 hover:bg-pj-slate-50">
                    Message
                  </Link>
                  {isProvider && NEXT_LABEL[b.status] ? (
                    <button
                      disabled={busy === b.id}
                      onClick={() => advance(b)}
                      className="rounded-full bg-pj-blue-600 py-2.5 text-sm font-bold text-white hover:bg-pj-blue-700 disabled:opacity-60"
                    >
                      {busy === b.id ? "…" : NEXT_LABEL[b.status]}
                    </button>
                  ) : b.status === "completed" ? (
                    <button onClick={() => setReviewing(b)} className="rounded-full bg-pj-blue-600 py-2.5 text-sm font-bold text-white hover:bg-pj-blue-700">
                      Leave a review
                    </button>
                  ) : (
                    <Link
                      href={`/bookings/${b.id}`}
                      className={`rounded-full py-2.5 text-center text-sm font-bold ${live ? "bg-pj-blue-600 text-white hover:bg-pj-blue-700" : "border border-pj-slate-200 text-pj-slate-800 hover:bg-pj-slate-50"}`}
                    >
                      {live ? "Track" : "Details"}
                    </Link>
                  )}
                </div>
                {b.total && b.status !== "cancelled" && (
                  <div className="mt-2 text-center text-xs text-pj-slate-500">
                    {b.payment_status === "paid" ? `✓ Paid $${Number(b.total)}` : `Pay $${Number(b.total)} in cash when it's done`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {again?.counterparty_name && (
        <div className="mt-4 rounded-3xl bg-pj-blue-50 p-5">
          <div className="flex items-center gap-3">
            <Dot name={again.counterparty_name} />
            <div className="min-w-0">
              <div className="font-bold text-pj-slate-900">Book {again.counterparty_name.split(" ")[0]} again?</div>
              <div className="truncate text-sm text-pj-slate-600">{again.service}</div>
            </div>
          </div>
          <Link
            href={`/providers/${again.provider_id}`}
            className="mt-4 block rounded-full bg-pj-blue-600 py-3 text-center text-sm font-bold text-white hover:bg-pj-blue-700"
          >
            Book again
          </Link>
        </div>
      )}

      {reviewing && <ReviewModal booking={reviewing} onClose={() => setReviewing(null)} />}
    </div>
  );
}

function ReviewModal({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const photoInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState<string | null>(null);

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhotoErr(null);
    try {
      const { url } = await uploadFile(f, "review");
      setPhotos((p) => [...p, url]);
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : "Could not upload photo.");
    } finally {
      e.target.value = "";
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      await api.postReview({ provider_id: booking.provider_id, booking_id: booking.id, rating, comment: comment || undefined, photos: photos.length ? photos : undefined });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-pj-slate-900">Rate your job</h3>
        <p className="text-sm text-pj-slate-500 mb-4">How was {booking.counterparty_name}?</p>
        <div className="flex gap-1 mb-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} className={`text-3xl ${n <= rating ? "text-amber-400" : "text-pj-slate-200"}`}>★</button>
          ))}
        </div>
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} className={inputClass} rows={3} placeholder="Share details of your experience…" />
        <div className="flex flex-wrap gap-2 mt-3">
          {photos.map((url, i) => (
            <div key={i} className="relative w-16 h-16 rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${url})` }}>
              <button onClick={() => setPhotos((p) => p.filter((_, idx) => idx !== i))} className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white text-xs">×</button>
            </div>
          ))}
          <button onClick={() => photoInput.current?.click()} className="w-16 h-16 rounded-lg border border-dashed border-pj-slate-300 text-pj-slate-400 text-xl">+</button>
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={onPhoto} />
        </div>
        {photoErr && <p className="text-sm text-red-600 mt-2">{photoErr}</p>}
        <div className="flex gap-2 mt-4">
          <Button className="flex-1" disabled={busy} onClick={submit}>{busy ? "Submitting…" : "Submit review"}</Button>
          <Button variant="ghost" onClick={onClose}>Skip</Button>
        </div>
      </div>
    </div>
  );
}
