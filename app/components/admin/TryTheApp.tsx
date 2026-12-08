"use client";

import { useState } from "react";
import { openAs } from "../../lib/testSession";

/**
 * "Try the app as a client / service provider": opens the admin's own test account (never a real
 * person's) so they can walk through the app without logging out. "Back to admin" brings them back.
 */
export default function TryTheApp({ compact = false }: { compact?: boolean }) {
  const [busy, setBusy] = useState<null | "customer" | "provider">(null);
  const [err, setErr] = useState<string | null>(null);
  const go = async (as: "customer" | "provider") => {
    setBusy(as);
    setErr(null);
    try {
      await openAs(as);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not open the test account.");
      setBusy(null);
    }
  };
  return (
    <div className={compact ? "pja-try compact" : "pja-card pja-try"}>
      {!compact && (
        <div className="txt">
          <b>Try the app</b>
          <span>See PocketJobs exactly as people do, using your own test accounts. They only ever deal with each other, never with real people.</span>
        </div>
      )}
      <div className="acts">
        <button type="button" className="pja-btn dark" disabled={busy !== null} onClick={() => void go("customer")}>
          {busy === "customer" ? "Opening…" : "Open as client"}
        </button>
        <button type="button" className="pja-btn dark" disabled={busy !== null} onClick={() => void go("provider")}>
          {busy === "provider" ? "Opening…" : "Open as service provider"}
        </button>
      </div>
      {err && <p className="err">{err}</p>}
    </div>
  );
}
