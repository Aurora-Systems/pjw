"use client";

import { useState, useSyncExternalStore } from "react";
import { backToAdmin, openAs, testingFromAdmin } from "../lib/testSession";

const never = () => () => {};

/**
 * Shown across the top of the app while an admin is using one of their test accounts, so it is
 * always obvious this is a test and the way back is one tap.
 */
export default function TestingBar({ role }: { role: string }) {
  const on = useSyncExternalStore(never, testingFromAdmin, () => false);
  const [busy, setBusy] = useState(false);
  if (!on || role === "admin") return null;
  const other = role === "provider" ? "customer" : "provider";
  return (
    <div className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 bg-amber-400 px-3 py-1.5 text-center text-[14px] font-semibold text-slate-900">
      <span>
        Test {role === "provider" ? "service provider" : "client"}
        <span className="hidden sm:inline">: only your other test account sees what you do here</span>
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          className="rounded-full bg-white/70 px-3 py-1 hover:bg-white"
          onClick={() => {
            setBusy(true);
            openAs(other).catch(() => setBusy(false));
          }}
        >
          {busy ? "Switching…" : `Switch to ${other === "provider" ? "service provider" : "client"}`}
        </button>
        <button type="button" className="rounded-full bg-slate-900 px-3 py-1 text-white hover:bg-slate-800" onClick={backToAdmin}>
          Back to admin
        </button>
      </span>
    </div>
  );
}
