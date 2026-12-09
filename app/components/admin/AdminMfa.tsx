"use client";

import "./admin.css";
import { useState } from "react";
import Image from "next/image";
import { api, ApiError, setSession, setToken } from "../../lib/api";

/**
 * Admin two-step sign-in (authenticator app). The server holds back admin powers until the
 * current sign-in has passed a code check (lib/auth.ts); these screens are the way through.
 * - <AdminMfaGate>: full screen, shown instead of the console while the check is pending.
 * - <AdminMfaSetupBanner>: an invitation inside the console for admins who haven't set it up.
 */

const codeInput =
  "w-full rounded-2xl px-4 py-3 text-center text-[22px] tracking-[0.35em] font-semibold outline-none";
const inputStyle = { background: "var(--a-inset)", border: "1px solid var(--a-line)", color: "var(--a-ink)" };

function message(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback;
}

/** Scan, confirm with a first code, then keep the recovery codes. */
function Setup({ onDone }: { onDone: () => void }) {
  const [qr, setQr] = useState<{ svg: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<string[] | null>(null);

  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.mfaSetup();
      setQr({ svg: r.qr_svg, secret: r.secret });
    } catch (e) {
      setErr(message(e, "Could not start the setup. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.mfaEnable(code.trim());
      setSession(r); // every older session was signed out; this one has passed the check
      setRecovery(r.recovery_codes);
    } catch (e) {
      setErr(message(e, "That code didn't work. Try the newest one."));
    } finally {
      setBusy(false);
    }
  };

  if (recovery) {
    return (
      <div className="space-y-4">
        <p className="font-semibold text-[17px]">Two-step sign-in is on.</p>
        <p className="pja-mut">
          Keep these recovery codes somewhere safe (a password manager is ideal). Each one works once, if you ever
          lose your phone. They won&apos;t be shown again.
        </p>
        <div className="grid grid-cols-2 gap-2 font-mono text-[15px] p-4 rounded-2xl" style={{ background: "var(--a-inset)" }}>
          {recovery.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="pja-btn ghost" onClick={() => navigator.clipboard?.writeText(recovery.join("\n"))}>
            Copy codes
          </button>
          <button className="pja-btn blue" onClick={onDone}>
            I&apos;ve saved them
          </button>
        </div>
      </div>
    );
  }

  if (!qr) {
    return (
      <div className="space-y-4">
        <p className="pja-mut">
          You&apos;ll need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or
          1Password.
        </p>
        {err && <p style={{ color: "var(--t-red)" }}>{err}</p>}
        <button className="pja-btn blue" onClick={start} disabled={busy}>
          {busy ? "Starting…" : "Set it up"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="pja-mut">1. In your authenticator app, add an account and scan this code.</p>
      <div
        className="mx-auto w-[200px] h-[200px] rounded-2xl bg-white p-2"
        // SVG made by our own server (lib/adminMfa.ts) from the otpauth link; contains no script.
        dangerouslySetInnerHTML={{ __html: qr.svg }}
      />
      <p className="pja-mut text-center text-[12px]">
        Can&apos;t scan? Enter this key instead: <span className="font-mono select-all">{qr.secret}</span>
      </p>
      <p className="pja-mut">2. Type the 6-digit code the app shows.</p>
      <input
        className={codeInput}
        style={inputStyle}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && code.length === 6 && confirm()}
        aria-label="6-digit code"
        autoFocus
      />
      {err && <p style={{ color: "var(--t-red)" }}>{err}</p>}
      <button className="pja-btn blue w-full" onClick={confirm} disabled={busy || code.length !== 6}>
        {busy ? "Checking…" : "Turn on two-step sign-in"}
      </button>
    </div>
  );
}

/** Type the current code (or a recovery code). */
function Verify({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.mfaVerify(code.trim());
      setToken(r.token); // same device session, now with admin powers for 12 hours
      if (r.recovery_left != null) {
        setLeft(r.recovery_left);
        return;
      }
      onDone();
    } catch (e) {
      setErr(message(e, "That code didn't work. Try the newest one."));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  if (left != null) {
    return (
      <div className="space-y-4">
        <p className="font-semibold">You&apos;re in, using a recovery code.</p>
        <p className="pja-mut">
          {left} recovery code{left === 1 ? "" : "s"} left. If your phone is lost, ask another admin to reset your
          two-step sign-in so you can set it up again.
        </p>
        <button className="pja-btn blue" onClick={onDone}>
          Continue
        </button>
      </div>
    );
  }

  const ready = recoveryMode ? /^[a-z0-9]{4}-?[a-z0-9]{4}$/i.test(code.trim()) : code.length === 6;
  return (
    <div className="space-y-4">
      <p className="pja-mut">
        {recoveryMode ? "Type one of your recovery codes." : "Open your authenticator app and type the 6-digit PocketJobs code."}
      </p>
      <input
        className={codeInput}
        style={inputStyle}
        inputMode={recoveryMode ? "text" : "numeric"}
        autoComplete="one-time-code"
        maxLength={recoveryMode ? 9 : 6}
        value={code}
        onChange={(e) => setCode(recoveryMode ? e.target.value.toLowerCase() : e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && ready && submit()}
        aria-label={recoveryMode ? "Recovery code" : "6-digit code"}
        autoFocus
      />
      {err && <p style={{ color: "var(--t-red)" }}>{err}</p>}
      <button className="pja-btn blue w-full" onClick={submit} disabled={busy || !ready}>
        {busy ? "Checking…" : "Continue"}
      </button>
      <button
        className="pja-link" style={{ display: "flex", margin: "0 auto" }}
        onClick={() => {
          setRecoveryMode((m) => !m);
          setCode("");
          setErr(null);
        }}
      >
        {recoveryMode ? "Use the authenticator app instead" : "Lost your phone? Use a recovery code"}
      </button>
    </div>
  );
}

/** Full-screen gate shown instead of the admin console until the code check has passed. */
export function AdminMfaGate({
  enrolled,
  email,
  onDone,
  onLogout,
}: {
  enrolled: boolean;
  email: string | null;
  onDone: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="pja">
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="pja-card w-full max-w-[420px]">
          <div className="flex items-center gap-3 mb-5">
            <Image src="/pocket_jobs_logo.png" alt="" width={40} height={40} className="rounded-xl" />
            <div>
              <div className="font-semibold text-[18px]">{enrolled ? "Two-step sign-in" : "Protect the admin console"}</div>
              {email && <div className="pja-mut">{email}</div>}
            </div>
          </div>
          {enrolled ? <Verify onDone={onDone} /> : <Setup onDone={onDone} />}
          <button className="pja-link" style={{ display: "flex", margin: "24px auto 0" }} onClick={onLogout}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

/** Inside the console: invites admins who haven't set up two-step sign-in to do it now. */
export function AdminMfaSetupBanner({ onDone }: { onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <>
      <div className="pja-warn mb-4" role="status">
        Turn on two-step sign-in to protect the admin console.
        <button className="pja-btn sm dark" onClick={() => setOpen(true)}>
          Set up
        </button>
        <button className="pja-link" onClick={() => setHidden(true)} aria-label="Hide for now">
          Later
        </button>
      </div>
      {open && (
        <div className="pja-drawer flex items-center justify-center px-4" onClick={() => setOpen(false)}>
          <div className="pja-card w-full max-w-[420px]" onClick={(e) => e.stopPropagation()}>
            <div className="font-semibold text-[18px] mb-4">Two-step sign-in</div>
            <Setup
              onDone={() => {
                setOpen(false);
                setHidden(true);
                onDone();
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
