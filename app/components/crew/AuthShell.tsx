"use client";

import { FestiveCorner } from "../festive/Festive";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import DeskCrew from "./DeskCrew";
import { crewBus } from "./sprites";

// Physics only loads on phones.
const PhonePile = dynamic(() => import("./PhonePile"), { ssr: false });

/** Rounded, soft fields in the style of the new sign-in design. */
export const field =
  "w-full rounded-[18px] border-[1.5px] border-transparent bg-pj-slate-100 px-[18px] py-4 text-base text-pj-slate-900 placeholder:text-pj-slate-400 outline-none transition hover:bg-[#EAF0F7] focus:border-pj-blue-600 focus:bg-white focus:shadow-[0_0_0_5px_rgba(37,99,235,.12)]";
export const goBtn =
  "w-full min-h-14 rounded-full bg-pj-blue-600 text-white text-base font-semibold shadow-[0_12px_24px_-12px_rgba(37,99,235,.7)] transition hover:bg-pj-blue-700 active:scale-[.98] disabled:opacity-60 cursor-pointer";

export function useIsDesktop() {
  const [desk, setDesk] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const set = () => setDesk(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return desk;
}

/** Six separate boxes; typing, backspace and paste move between them. Reports the joined code. */
export function CodeBoxes({ value, onChange, onComplete }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");
  // first box on open, and again after a wrong code clears the boxes
  useEffect(() => {
    if (value === "") refs.current[0]?.focus();
  }, [value]);
  const set = (next: string) => {
    onChange(next);
    if (next.length === 6) onComplete(next);
  };
  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-digit code" data-otp>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className={`${field} px-0 py-[15px] text-center text-[22px] font-bold rounded-2xl`}
          inputMode="numeric"
          maxLength={1}
          autoComplete={i ? "off" : "one-time-code"}
          aria-label={`Digit ${i + 1}`}
          value={d}
          onFocus={(e) => crewBus.emit({ type: "focus", kind: "code", el: e.currentTarget })}
          onBlur={() => crewBus.emit({ type: "blur", kind: "code" })}
          onChange={(e) => {
            const c = e.target.value.replace(/\D/g, "").slice(-1);
            const arr = digits.slice();
            arr[i] = c;
            set(arr.join("").slice(0, 6));
            if (c && refs.current[i + 1]) refs.current[i + 1]!.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && refs.current[i - 1]) refs.current[i - 1]!.focus();
          }}
          onPaste={(e) => {
            const d6 = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
            if (!d6) return;
            e.preventDefault();
            set(d6);
            refs.current[Math.min(d6.length, 5)]?.focus();
          }}
        />
      ))}
    </div>
  );
}


/**
 * The cartoon-crew layout shared by sign-in and sign-up. Desktop: crew on pale blue, form on the
 * right. Phone: the tools fall into a band on top, the form card slides up below. `form` is
 * rendered only once we know which layout is showing (so each input exists once on the page).
 */
export function AuthShell({ form }: { form: (desk: boolean) => ReactNode }) {
  const desk = useIsDesktop();
  const [cardIn, setCardIn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setCardIn(true), 120);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="min-h-[100svh] bg-pj-slate-100 lg:p-6 lg:flex lg:items-center">
      {/* desktop: crew on pale blue, form on the right */}
      <div className="hidden lg:grid w-full max-w-[1240px] mx-auto min-h-[640px] grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] bg-white rounded-[22px] overflow-hidden border border-pj-slate-200">
        <div className="pjx-host bg-pj-blue-50 flex flex-col justify-between gap-3 p-8">
          <FestiveCorner snow={false} />
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-pj-slate-900">
            Pocket<span className="text-pj-blue-600">Jobs</span>
          </Link>
          {desk && <DeskCrew />}
          <p className="text-[15px] text-pj-slate-600 max-w-[30ch]">Work made simple, opportunities made possible.</p>
        </div>
        <div className="flex items-center justify-center px-8 py-10">{desk && form(true)}</div>
      </div>

      {/* phone: tools fall into the band on top, rounded card slides up below */}
      <div className="lg:hidden flex flex-col min-h-[100svh] overflow-hidden">
        <div className="pjx-host relative h-[44svh] min-h-[260px] bg-gradient-to-b from-[#DBEAFE] to-[#EFF6FF]">
          <FestiveCorner />
          <Link href="/" className="absolute left-5 top-4 z-10 text-lg font-extrabold tracking-tight text-pj-slate-900">
            Pocket<span className="text-pj-blue-600">Jobs</span>
          </Link>
          {desk === false && <PhonePile className="absolute inset-0" />}
        </div>
        <div className={`pjc-card ${cardIn ? "pjc-in" : ""} relative -mt-10 flex-1 rounded-t-[38px] bg-white px-6 pt-7 pb-8 shadow-[0_-12px_30px_-18px_rgba(15,23,42,.35)]`}>
          {desk === false && form(false)}
        </div>
      </div>
    </div>
  );

}
