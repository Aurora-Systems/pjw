"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import ResendOtp from "../components/ResendOtp";
import DeskCrew from "../components/crew/DeskCrew";
import { crewBus } from "../components/crew/sprites";
import { api, setToken, ApiError } from "../lib/api";

// Physics only loads on phones.
const PhonePile = dynamic(() => import("../components/crew/PhonePile"), { ssr: false });

/**
 * Where to go after signing in. A shared job sends people here with ?next=/work?job=…, so they
 * land back on that job. Only same-site paths are honoured (never "//evil.com"), and the offer
 * page only makes sense for providers.
 */
function afterSignIn(role: string | undefined): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/dashboard";
  if (next.startsWith("/work") && role !== "provider") return "/dashboard";
  return next;
}

/** Rounded, soft fields in the style of the new sign-in design. */
const field =
  "w-full rounded-[18px] border-[1.5px] border-transparent bg-pj-slate-100 px-[18px] py-4 text-base text-pj-slate-900 placeholder:text-pj-slate-400 outline-none transition hover:bg-[#EAF0F7] focus:border-pj-blue-600 focus:bg-white focus:shadow-[0_0_0_5px_rgba(37,99,235,.12)]";
const goBtn =
  "w-full min-h-14 rounded-full bg-pj-blue-600 text-white text-base font-semibold shadow-[0_12px_24px_-12px_rgba(37,99,235,.7)] transition hover:bg-pj-blue-700 active:scale-[.98] disabled:opacity-60 cursor-pointer";

function useIsDesktop() {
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
function CodeBoxes({ value, onChange, onComplete }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void }) {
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

export default function LoginPage() {
  const router = useRouter();
  const desk = useIsDesktop();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cardIn, setCardIn] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setCardIn(true), 120);
    return () => clearTimeout(t);
  }, []);

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) {
      crewBus.emit({ type: "oops" });
      return setError("Enter a valid email.");
    }
    setBusy(true);
    try {
      await api.requestOtp(email.trim().toLowerCase());
      setStep("code");
    } catch (err) {
      crewBus.emit({ type: "oops" });
      setError(err instanceof ApiError ? err.message : "Could not send the code.");
    } finally {
      setBusy(false);
    }
  };

  const verify = async (code: string) => {
    setError(null);
    if (code.length < 6) return setError("Enter all 6 digits.");
    if (busy) return;
    setBusy(true);
    try {
      const { token, user } = await api.verifyOtp({ email: email.trim().toLowerCase(), otp: code.trim() });
      setToken(token);
      crewBus.emit({ type: "win" });
      setTimeout(() => router.push(afterSignIn(user?.role)), 700);
    } catch (err) {
      crewBus.emit({ type: "oops" });
      setError(err instanceof ApiError ? err.message : "That code didn't work. Try again.");
      setOtp("");
      setBusy(false);
    }
  };

  const backToEmail = () => {
    setStep("email");
    setOtp("");
    setError(null);
    crewBus.emit({ type: "reset" });
  };

  const form = (
    <div className="mx-auto w-full max-w-[380px]">
      {desk && <Image src="/pocket_jobs_logo.png" alt="PocketJobs" width={52} height={52} className="mx-auto mb-[18px] rounded-2xl" />}
      <h1 className="text-[28px] lg:text-[32px] lg:text-center font-extrabold tracking-tight leading-tight text-pj-slate-900 mb-1.5">
        {step === "email" ? "Welcome back!" : "Enter your code"}
      </h1>
      <p className="text-[15px] lg:text-center text-pj-slate-500 mb-5 lg:mb-6">
        {step === "email" ? (
          "Enter your email and we'll send you a code."
        ) : (
          <>
            We sent it to <strong className="text-pj-slate-700">{email}</strong>. Can&apos;t find it? Check Spam or Promotions.
          </>
        )}
      </p>

      {step === "email" ? (
        <form onSubmit={sendCode} noValidate>
          <label htmlFor="email" className="block text-[13px] font-semibold text-pj-slate-900 mb-2">
            Email
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              crewBus.emit({ type: "input", kind: "email", el: e.currentTarget });
            }}
            onFocus={(e) => crewBus.emit({ type: "focus", kind: "email", el: e.currentTarget })}
            onBlur={() => crewBus.emit({ type: "blur", kind: "email" })}
            className={field}
            placeholder="you@example.com"
          />
          <p className="min-h-[22px] mt-2.5 text-sm font-semibold text-red-600" aria-live="polite">{error}</p>
          <button type="submit" className={`${goBtn} mt-3`} disabled={busy}>
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            verify(otp);
          }}
          noValidate
        >
          <CodeBoxes value={otp} onChange={setOtp} onComplete={verify} />
          <p className="min-h-[22px] mt-2.5 text-sm font-semibold text-red-600" aria-live="polite">{error}</p>
          <button type="submit" className={`${goBtn} mt-3`} disabled={busy}>
            {busy ? "Checking…" : "Verify and continue"}
          </button>
          <div className="mt-3 text-center">
            <ResendOtp email={email} onError={setError} onResent={() => setOtp("")} />
          </div>
          <button type="button" onClick={backToEmail} className="mt-1 w-full min-h-11 text-sm font-semibold text-pj-blue-600 hover:text-pj-blue-700 cursor-pointer">
            Use a different email
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-pj-slate-500">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="font-semibold text-pj-blue-600 hover:text-pj-blue-700">
          Sign up
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-pj-slate-400">
        By continuing you agree to the{" "}
        <Link href="/legal/terms" className="underline underline-offset-2">Terms</Link> and{" "}
        <Link href="/legal/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
      </p>
    </div>
  );

  return (
    <div className="min-h-[100svh] bg-pj-slate-100 lg:p-6 lg:flex lg:items-center">
      {/* desktop: crew on pale blue, form on the right */}
      <div className="hidden lg:grid w-full max-w-[1240px] mx-auto min-h-[640px] grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] bg-white rounded-[22px] overflow-hidden border border-pj-slate-200">
        <div className="bg-pj-blue-50 flex flex-col justify-between gap-3 p-8">
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-pj-slate-900">
            Pocket<span className="text-pj-blue-600">Jobs</span>
          </Link>
          {desk && <DeskCrew />}
          <p className="text-[15px] text-pj-slate-600 max-w-[30ch]">Work made simple, opportunities made possible.</p>
        </div>
        <div className="flex items-center justify-center px-8 py-10">{desk && form}</div>
      </div>

      {/* phone: tools fall into the band on top, rounded card slides up below */}
      <div className="lg:hidden flex flex-col min-h-[100svh] overflow-hidden">
        <div className="relative h-[44svh] min-h-[260px] bg-gradient-to-b from-[#DBEAFE] to-[#EFF6FF]">
          <Link href="/" className="absolute left-5 top-4 z-10 text-lg font-extrabold tracking-tight text-pj-slate-900">
            Pocket<span className="text-pj-blue-600">Jobs</span>
          </Link>
          {desk === false && <PhonePile className="absolute inset-0" />}
        </div>
        <div className={`pjc-card ${cardIn ? "pjc-in" : ""} relative -mt-10 flex-1 rounded-t-[38px] bg-white px-6 pt-7 pb-8 shadow-[0_-12px_30px_-18px_rgba(15,23,42,.35)]`}>
          {desk === false && form}
        </div>
      </div>
    </div>
  );
}
