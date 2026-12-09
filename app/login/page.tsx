"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import ResendOtp from "../components/ResendOtp";
import { AuthShell, CodeBoxes, field, goBtn } from "../components/crew/AuthShell";
import { crewBus } from "../components/crew/sprites";
import { api, setSession, ApiError } from "../lib/api";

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

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
      const signedIn = await api.verifyOtp({ email: email.trim().toLowerCase(), otp: code.trim() });
      const user = signedIn.user;
      setSession(signedIn);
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

  const form = (desk: boolean) => (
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

  return <AuthShell form={(desk) => form(desk)} />;
}
