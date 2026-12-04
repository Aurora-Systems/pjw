"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "../../lib/api";

/**
 * Panic button. Hold for 3 seconds (so it can't go off in a pocket), then:
 *  1. your location is taken and PocketJobs safety is alerted (admin Messages, marked SOS),
 *  2. one tap calls police, ambulance or fire,
 *  3. one tap sends your emergency contacts a WhatsApp or SMS with your live location.
 * A website can't dial or text silently, so the calls and messages open on the phone for the
 * person to send. Emergency contacts are kept on this phone only.
 */
type Contact = { name: string; phone: string };
const KEY = "pj_sos_contacts";
const SERVICES = [
  { label: "Police", number: "995" },
  { label: "Ambulance", number: "994" },
  { label: "Fire", number: "993" },
];
const HOLD_MS = 3000;

function loadContacts(): Contact[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Contact[]) : [];
  } catch {
    return [];
  }
}

export default function SosPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "safe">("idle");
  const [where, setWhere] = useState<{ lat: number; lng: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState<Contact>({ name: "", phone: "" });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const started = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read saved contacts once on mount
    setContacts(loadContacts());
  }, []);

  const save = (next: Contact[]) => {
    setContacts(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };

  const fire = () => {
    setState("sending");
    setErr(null);
    const send = (pos: GeolocationPosition | null) => {
      const lat = pos?.coords.latitude ?? null;
      const lng = pos?.coords.longitude ?? null;
      if (lat != null && lng != null) setWhere({ lat, lng });
      api
        .sos({ lat, lng, accuracy: pos?.coords.accuracy ?? null, kind: "alert" })
        .then(() => setState("sent"))
        .catch(() => {
          setErr("We couldn't reach PocketJobs. Call for help and message your contacts below.");
          setState("sent");
        });
    };
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(send, () => send(null), { enableHighAccuracy: true, timeout: 8000 });
    } else send(null);
  };

  const startHold = () => {
    if (state === "sending") return;
    started.current = 0;
    timer.current = setInterval(() => {
      started.current += 40;
      const p = Math.min(1, started.current / HOLD_MS);
      setProgress(p);
      if (p >= 1) {
        stopHold();
        if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
        fire();
      }
    }, 40);
  };
  const stopHold = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  };

  const mapLink = where ? `https://maps.google.com/?q=${where.lat.toFixed(6)},${where.lng.toFixed(6)}` : "";
  const alertText = `I need help urgently. This is my location right now: ${mapLink || "(location off)"} (sent from PocketJobs SOS)`;
  const digits = (p: string) => p.replace(/[^\d+]/g, "").replace(/^0/, "263").replace(/^\+/, "");
  const active = state === "sending" || state === "sent";

  return (
    <div className="mx-auto max-w-md">
      <Link href="/dashboard" className="text-sm font-semibold text-pj-blue-600">
        ← Back
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold text-pj-slate-900">Emergency SOS</h1>
      <p className="mt-1 text-pj-slate-600">
        {active ? "Help is being alerted. Use the buttons below." : "Press and hold the button for 3 seconds if you feel unsafe."}
      </p>

      {state !== "safe" && (
        <div className="my-8 grid place-items-center">
          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !timer.current) startHold();
            }}
            onKeyUp={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            aria-label="Hold for 3 seconds to send an SOS"
            className="relative grid h-52 w-52 select-none place-items-center rounded-full text-white"
            style={{
              background: `conic-gradient(#fff ${progress * 360}deg, rgba(255,255,255,.25) 0)`,
              padding: 8,
              boxShadow: "0 0 0 14px rgba(229,56,59,.12), 0 0 0 28px rgba(229,56,59,.06)",
              backgroundColor: "#E5383B",
            }}
          >
            <span className="grid h-full w-full place-items-center rounded-full bg-[#E5383B] text-center">
              <span>
                <span className="block text-5xl font-extrabold">SOS</span>
                <span className="mt-1 block text-sm opacity-90">
                  {state === "sending" ? "Sending…" : state === "sent" ? "Alert sent" : progress > 0 ? "Keep holding" : "Hold 3 seconds"}
                </span>
              </span>
            </span>
          </button>
        </div>
      )}

      {err && <p className="mb-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">{err}</p>}
      {state === "sent" && !err && (
        <p className="mb-4 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
          PocketJobs safety has your alert{where ? " and your location" : ""}. Now call for help or message your people.
        </p>
      )}
      {state === "safe" && (
        <p className="my-6 rounded-2xl bg-emerald-50 p-4 text-emerald-900 ring-1 ring-emerald-200">
          Glad you&apos;re safe. We&apos;ve let PocketJobs safety know.
        </p>
      )}

      <h2 className="mb-2 font-bold text-pj-slate-900">Call emergency services</h2>
      <div className="grid grid-cols-3 gap-2">
        {SERVICES.map((s) => (
          <a key={s.number} href={`tel:${s.number}`} className="rounded-2xl bg-white p-3 text-center ring-1 ring-pj-slate-200 hover:ring-red-300">
            <span className="block text-xl font-extrabold text-[#E5383B]">{s.number}</span>
            <span className="text-sm text-pj-slate-600">{s.label}</span>
          </a>
        ))}
      </div>

      <h2 className="mb-2 mt-6 font-bold text-pj-slate-900">Your emergency contacts</h2>
      {contacts.length === 0 && <p className="mb-2 text-sm text-pj-slate-500">Add family or friends so you can alert them in one tap. Saved on this phone only.</p>}
      <div className="space-y-2">
        {contacts.map((c, i) => (
          <div key={`${c.phone}-${i}`} className="flex items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-pj-slate-200">
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-pj-slate-900">{c.name}</div>
              <div className="text-xs text-pj-slate-500">{c.phone}</div>
            </div>
            <a href={`https://wa.me/${digits(c.phone)}?text=${encodeURIComponent(alertText)}`} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
              WhatsApp
            </a>
            <a href={`sms:${c.phone}?body=${encodeURIComponent(alertText)}`} className="rounded-full bg-pj-blue-600 px-3 py-1.5 text-xs font-semibold text-white">
              SMS
            </a>
            <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="rounded-full bg-pj-slate-100 px-3 py-1.5 text-xs font-semibold text-pj-slate-700">
              Call
            </a>
            {!active && (
              <button type="button" aria-label={`Remove ${c.name}`} onClick={() => save(contacts.filter((_, j) => j !== i))} className="px-1 text-pj-slate-400 hover:text-red-500">
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      {contacts.length < 5 && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim() || form.phone.replace(/\D/g, "").length < 7) return;
            save([...contacts, { name: form.name.trim(), phone: form.phone.trim() }]);
            setForm({ name: "", phone: "" });
          }}
        >
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" aria-label="Contact name" className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 ring-1 ring-pj-slate-200" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" inputMode="tel" aria-label="Contact phone" className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 ring-1 ring-pj-slate-200" />
          <button type="submit" className="rounded-xl bg-pj-slate-900 px-3 font-semibold text-white">
            Add
          </button>
        </form>
      )}

      {active && typeof navigator.share === "function" && (
        <button type="button" onClick={() => navigator.share({ text: alertText }).catch(() => undefined)} className="mt-4 w-full rounded-2xl bg-pj-slate-900 py-3 font-semibold text-white">
          Share my location with anyone
        </button>
      )}

      {active && (
        <button
          type="button"
          onClick={() => {
            if (!window.confirm("Mark yourself as safe?")) return;
            api.sos({ kind: "safe" }).catch(() => undefined);
            setState("safe");
          }}
          className="mt-3 w-full rounded-2xl bg-emerald-600 py-3 font-semibold text-white"
        >
          I&apos;m safe now
        </button>
      )}
      <p className="mt-6 text-xs text-pj-slate-400">Numbers shown are Zimbabwe&apos;s national emergency lines. If one doesn&apos;t connect, try 112 from a mobile phone.</p>
    </div>
  );
}
