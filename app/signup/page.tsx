"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import ResendOtp from "../components/ResendOtp";
import { AuthShell, CodeBoxes, field, goBtn } from "../components/crew/AuthShell";
import { crewBus } from "../components/crew/sprites";
import { api, setSession, ApiError } from "../lib/api";
import type { AccountType, UserRole } from "../lib/types";

const ROLES: { value: UserRole; title: string; sub: string; icon: string }[] = [
  { value: "customer", title: "Hire help", sub: "Post a job, get offers", icon: "M3 11l9-7 9 7M5 10v10h14V10" },
  { value: "provider", title: "Find work", sub: "Earn with your skills", icon: "M14.7 6.3a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.7-7.7zM5 3l3 3-2 2-3-3" },
  { value: "corporate", title: "Hire a team", sub: "Bulk or ongoing work", icon: "M9 8a3.5 3.5 0 1 0 0-.01M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" },
];

/** Sign-up in the same cartoon-crew layout as sign-in: same fields, code boxes and reactions. */
export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<"details" | "code">("details");
  const [role, setRole] = useState<UserRole>("customer");
  const [accountType, setAccountType] = useState<AccountType>("individual");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const oops = (msg: string) => {
    crewBus.emit({ type: "oops" });
    setError(msg);
  };

  const sendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim()) return oops("Enter your name.");
    if (!email.includes("@")) return oops("Enter a valid email.");
    setBusy(true);
    try {
      await api.requestOtp(email.trim().toLowerCase());
      setStep("code");
    } catch (err) {
      oops(err instanceof ApiError ? err.message : "Could not send the code.");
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
      const signedIn = await api.verifyOtp({
        email: email.trim().toLowerCase(),
        otp: code.trim(),
        role,
        full_name: fullName.trim(),
        account_type: role === "corporate" ? accountType : undefined,
        signup: true,
      });
      setSession(signedIn);
      crewBus.emit({ type: "win" });
      setTimeout(() => router.push("/dashboard"), 700);
    } catch (err) {
      oops(err instanceof ApiError ? err.message : "That code didn't work. Try again.");
      setOtp("");
      setBusy(false);
    }
  };

  const back = () => {
    setStep("details");
    setOtp("");
    setError(null);
    crewBus.emit({ type: "reset" });
  };

  const typing = {
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => crewBus.emit({ type: "focus", kind: "email", el: e.currentTarget }),
    onBlur: () => crewBus.emit({ type: "blur", kind: "email" }),
  };

  const form = (desk: boolean) => (
    <div className="mx-auto w-full max-w-[400px]">
      {desk && <Image src="/pocket_jobs_logo.png" alt="PocketJobs" width={52} height={52} className="mx-auto mb-[18px] rounded-2xl" />}
      <h1 className="text-[28px] lg:text-[32px] lg:text-center font-extrabold tracking-tight leading-tight text-pj-slate-900 mb-1.5">
        {step === "details" ? "Join PocketJobs" : "Enter your code"}
      </h1>
      <p className="text-[15px] lg:text-center text-pj-slate-500 mb-5 lg:mb-6">
        {step === "details" ? (
          "It's free. We'll email you a code, no password needed."
        ) : (
          <>
            We sent it to <strong className="text-pj-slate-700">{email}</strong>. Can&apos;t find it? Check Spam or Promotions.
          </>
        )}
      </p>

      {step === "details" ? (
        <form onSubmit={sendCode} noValidate>
          <p className="block text-[13px] font-semibold text-pj-slate-900 mb-2">I want to</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="I want to">
            {ROLES.map((r) => {
              const on = role === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setRole(r.value)}
                  className={`flex flex-col items-center gap-1.5 rounded-[18px] border-[1.5px] px-2 py-3 text-center transition cursor-pointer ${
                    on ? "border-pj-blue-600 bg-pj-blue-50 shadow-[0_0_0_4px_rgba(37,99,235,.10)]" : "border-transparent bg-pj-slate-100 hover:bg-[#EAF0F7]"
                  }`}
                >
                  <span className={`grid h-9 w-9 place-items-center rounded-full ${on ? "bg-pj-blue-600 text-white" : "bg-white text-pj-slate-600"}`}>
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={r.icon} /></svg>
                  </span>
                  <span className="text-[14px] font-bold leading-tight text-pj-slate-900">{r.title}</span>
                  <span className="text-[11px] leading-tight text-pj-slate-500">{r.sub}</span>
                </button>
              );
            })}
          </div>

          {role === "corporate" && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["individual", "company"] as AccountType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAccountType(t)}
                  className={`rounded-full border-[1.5px] px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                    accountType === t ? "border-pj-blue-600 bg-pj-blue-50 text-pj-blue-700" : "border-transparent bg-pj-slate-100 text-pj-slate-600 hover:bg-[#EAF0F7]"
                  }`}
                >
                  {t === "individual" ? "As an individual" : "As a company"}
                </button>
              ))}
            </div>
          )}

          <label htmlFor="name" className="mt-5 block text-[13px] font-semibold text-pj-slate-900 mb-2">Full name</label>
          <input
            id="name"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              crewBus.emit({ type: "input", kind: "email", el: e.currentTarget });
            }}
            {...typing}
            className={field}
            placeholder="Rumbi Chideya"
          />

          <label htmlFor="email" className="mt-4 block text-[13px] font-semibold text-pj-slate-900 mb-2">Email</label>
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
            {...typing}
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
            {busy ? "Checking…" : "Create my account"}
          </button>
          <div className="mt-3 text-center">
            <ResendOtp email={email} onError={setError} onResent={() => setOtp("")} />
          </div>
          <button type="button" onClick={back} className="mt-1 w-full min-h-11 text-sm font-semibold text-pj-blue-600 hover:text-pj-blue-700 cursor-pointer">
            Change my details
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-pj-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-pj-blue-600 hover:text-pj-blue-700">
          Log in
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-pj-slate-400">
        By continuing you agree to the{" "}
        <Link href="/legal/terms" className="underline underline-offset-2">Terms</Link> and{" "}
        <Link href="/legal/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
      </p>
    </div>
  );

  return <AuthShell form={form} />;
}
