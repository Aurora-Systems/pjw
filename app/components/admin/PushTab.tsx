"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { inputClass } from "../ui";
import Button from "../Button";
import { ConfirmDialog, ErrorNote, FilterPills, errText } from "./shared";

/**
 * Mass notification: a short message that lands in everyone's notifications inbox and, where
 * they allow it, pops up on their phone as a push. For longer news, use "Email users".
 */
type Audience = "all" | "customers" | "providers" | "corporate";
type Link = "none" | "post" | "jobs-feed" | "verify" | "wallet" | "update";

const AUDIENCE_LABEL: Record<Audience, string> = { all: "Everyone", customers: "Clients", providers: "Providers", corporate: "Businesses" };
const LINK_LABEL: Record<Link, string> = {
  none: "Just open the app",
  post: "Post a job",
  "jobs-feed": "Jobs near me (workers)",
  verify: "Verify my ID (workers)",
  wallet: "Wallet",
  update: "Update the app (opens the App Store / Google Play)",
};

export default function PushTab() {
  const [audience, setAudience] = useState<Audience>("all");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState<Link>("none");
  const [counts, setCounts] = useState<Record<Audience, { people: number; push: number }> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.adminPushSend>> | null>(null);

  useEffect(() => {
    api.adminPushAudiences().then((r) => setCounts(r.audiences)).catch((e) => setErr(errText(e)));
  }, []);

  const c = counts?.[audience];
  const ready = title.trim().length > 0 && body.trim().length > 0;

  const send = async () => {
    const r = await api.adminPushSend({ audience, title: title.trim(), body: body.trim(), link });
    setResult(r);
    setTitle("");
    setBody("");
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <div className="space-y-5">
        {err && <ErrorNote>{err}</ErrorNote>}
        {result && (
          <div className="rounded-2xl bg-emerald-50 ring-1 ring-emerald-200 p-4 text-sm text-emerald-900">
            Sent to {result.in_app.toLocaleString()} inboxes.{" "}
            {result.push_configured
              ? `It went to the phones of ${result.push_accepted.toLocaleString()} of them. The other ${(result.in_app - result.push_accepted).toLocaleString()} have notifications off or haven't opened a recent app version, so they only see it in the app.`
              : "Push isn't set up on the server (OneSignal keys), so it went to inboxes only."}
          </div>
        )}

        <div>
          <p className="text-sm font-semibold text-pj-slate-700 mb-2">Who gets it</p>
          <FilterPills
            options={(Object.keys(AUDIENCE_LABEL) as Audience[]).map((a) => ({ value: a, label: AUDIENCE_LABEL[a], count: counts?.[a].people }))}
            value={audience}
            onChange={setAudience}
          />
          {c && (
            <p className="mt-2 text-xs text-pj-slate-400">
              {c.people.toLocaleString()} people get it in the app. It also pops up on the phones of those who allowed notifications.
            </p>
          )}
        </div>

        <label className="block">
          <span className="block text-sm font-semibold text-pj-slate-700 mb-1">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={65} placeholder="New jobs in Harare today" className={inputClass} />
          <span className="block text-xs text-pj-slate-400 mt-1">{title.length}/65</span>
        </label>

        <label className="block">
          <span className="block text-sm font-semibold text-pj-slate-700 mb-1">Message</span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={240} placeholder="12 cleaning and garden jobs were posted near you. Send an offer, it's free." className={inputClass} />
          <span className="block text-xs text-pj-slate-400 mt-1">{body.length}/240. Phones cut long messages short, so lead with the point.</span>
        </label>

        <div>
          <p className="text-sm font-semibold text-pj-slate-700 mb-2">When they tap it</p>
          <FilterPills options={(Object.keys(LINK_LABEL) as Link[]).map((l) => ({ value: l, label: LINK_LABEL[l] }))} value={link} onChange={setLink} />
        </div>

        <Button disabled={!ready} onClick={() => setConfirm(true)}>
          Send notification
        </Button>
      </div>

      {/* Preview */}
      <div>
        <p className="text-sm font-semibold text-pj-slate-700 mb-2">How it looks on a phone</p>
        <div className="rounded-[28px] bg-pj-slate-900 p-5">
          <div className="rounded-2xl bg-white/95 p-3.5 shadow-lg flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/pocket_jobs_logo_256.webp" alt="" className="h-9 w-9 rounded-lg flex-none" />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-pj-slate-900 truncate">{title || "Your title"}</p>
              <p className="text-[13px] text-pj-slate-600 line-clamp-3">{body || "Your message"}</p>
            </div>
          </div>
        </div>
      </div>

      {confirm && (
        <ConfirmDialog
          title={`Notify ${AUDIENCE_LABEL[audience].toLowerCase()}?`}
          confirmLabel={`Send to ${c ? c.people.toLocaleString() : ""} people`}
          showReason={false}
          onConfirm={send}
          onClose={() => setConfirm(false)}
        >
          <p>
            &ldquo;{title}&rdquo; goes to every {AUDIENCE_LABEL[audience] === "Everyone" ? "user" : AUDIENCE_LABEL[audience].toLowerCase().replace(/s$/, "")} right away. It can&apos;t be
            recalled.
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}
