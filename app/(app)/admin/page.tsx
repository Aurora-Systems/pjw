"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "../../lib/api";
import { Card, Empty } from "../../components/ui";
import Button from "../../components/Button";
import type { AdminUser, VerificationItem } from "../../lib/types";
import { ConfirmDialog, ErrorNote, errText } from "../../components/admin/shared";
import PeopleTab from "../../components/admin/PeopleTab";
import SafetyTab from "../../components/admin/SafetyTab";
import JobsTab from "../../components/admin/JobsTab";
import EnquiriesTab from "../../components/admin/EnquiriesTab";
import WalletTab, { type WalletTarget } from "../../components/admin/WalletTab";
import AuditTab from "../../components/admin/AuditTab";
import EmailTab from "../../components/admin/EmailTab";
import PushTab from "../../components/admin/PushTab";
import ThemeTab from "../../components/admin/ThemeTab";
import { PageTitle } from "../../components/admin/look";
import { refreshAdminCounts } from "../../components/admin/AdminShell";

/**
 * The admin console. The section comes from ?tab= (the pill nav in AdminShell links to each one),
 * so every view can be linked to and survives a reload. Old links keep working: email and push
 * open "Reach everyone", disputes open Safety.
 */
const TABS = ["users", "jobs", "verifications", "safety", "wallet", "enquiries", "reach", "theme", "audit"] as const;
type Tab = (typeof TABS)[number];

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <Console />
    </Suspense>
  );
}

function Console() {
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("tab") || "users";
  const tab: Tab = raw === "email" || raw === "push" ? "reach" : raw === "disputes" ? "safety" : (TABS as readonly string[]).includes(raw) ? (raw as Tab) : "users";
  const q = params.get("q") || "";

  /** Set when an admin jumps from a person into their wallet. */
  const [walletTarget, setWalletTarget] = useState<WalletTarget | null>(null);
  const [reach, setReach] = useState<"push" | "email">(raw === "email" ? "email" : "push");

  const go = useCallback((t: string, extra = "") => router.push(`/admin?tab=${t}${extra}`), [router]);

  const openWallet = (u: AdminUser) => {
    setWalletTarget({ id: u.id, full_name: u.full_name, email: u.email, avatar_url: u.avatar_url });
    go("wallet");
  };

  return (
    <>
      {tab === "users" && (
        <PeopleTab
          key={q}
          initialQ={q}
          autoFocus={params.get("focus") === "1"}
          onOpenWallet={openWallet}
          onOpenJobs={(u) => go("jobs", `&q=${encodeURIComponent(u.full_name)}`)}
        />
      )}
      {tab === "safety" && <SafetyTab onOpenPerson={(name) => go("users", `&q=${encodeURIComponent(name)}`)} />}
      {tab === "jobs" && (
        <>
          <PageTitle title="Jobs & bookings" sub="Every job posted, its offers and where it stands. Search by title, area, trade or client." />
          <JobsTab key={q} initialQ={q} />
        </>
      )}
      {tab === "verifications" && <ApprovalsSection />}
      {tab === "wallet" && (
        <>
          <PageTitle title="Money" sub="Worker wallets: balances, top-ups, commission and refunds. Every change is audited." />
          {/* Keyed on the target so arriving from a person always lands on that wallet. */}
          <WalletTab key={walletTarget?.id ?? "none"} initialTarget={walletTarget} />
        </>
      )}
      {tab === "enquiries" && (
        <>
          <PageTitle title="Messages" sub="Help requests from the contact form and support. Reply by email from here." />
          <EnquiriesTab onCounts={() => refreshAdminCounts()} />
        </>
      )}
      {tab === "reach" && (
        <>
          <PageTitle
            title="Broadcast"
            sub="Send a notification to phones, or an email, to everyone or one group."
            right={
              <span className="pja-seg">
                <button className={reach === "push" ? "on" : ""} onClick={() => setReach("push")}>
                  Notification
                </button>
                <button className={reach === "email" ? "on" : ""} onClick={() => setReach("email")}>
                  Email
                </button>
              </span>
            }
          />
          {reach === "push" ? <PushTab /> : <EmailTab />}
        </>
      )}
      {tab === "theme" && (
        <>
          <PageTitle title="Seasonal theme" sub="What the phone apps and the website dress up as, and until when." />
          <ThemeTab />
        </>
      )}
      {tab === "audit" && (
        <>
          <PageTitle title="Audit trail" sub="Every admin action, who did it and why." />
          <AuditTab />
        </>
      )}
    </>
  );
}

/** Approvals: the sign-ups the risk check held back. */
function ApprovalsSection() {
  const [queue, setQueue] = useState<VerificationItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setQueue((await api.adminVerifications()).queue);
      setErr(null);
    } catch (e) {
      setErr(errText(e, "Could not load approvals."));
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data once on mount
    void load();
  }, [load]);
  const review = async (id: string, action: "approve" | "reject") => {
    await api.reviewVerification(id, action);
    setQueue((q) => (q ? q.filter((x) => x.id !== id) : q));
    refreshAdminCounts();
  };
  return (
    <>
      <PageTitle title="Approvals" sub="New workers the risk check held back, with the reasons. Everyone else is approved automatically." />
      {err && (
        <div className="mb-4">
          <ErrorNote onRetry={() => void load()}>{err}</ErrorNote>
        </div>
      )}
      {queue && <VerificationsTab queue={queue} onReview={review} />}
    </>
  );
}

/** The original verification queue: the admin-granted permission-to-work gate. */
function VerificationsTab({
  queue,
  onReview,
}: {
  queue: VerificationItem[];
  onReview: (id: string, action: "approve" | "reject") => Promise<void>;
}) {
  const [rejecting, setRejecting] = useState<VerificationItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const approve = async (p: VerificationItem) => {
    setBusy(p.id);
    setErr(null);
    try {
      await onReview(p.id, "approve");
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {err && (
        <div className="mb-4">
          <ErrorNote>{err}</ErrorNote>
        </div>
      )}

      {queue.length === 0 ? (
        <Empty>Queue clear 🎉</Empty>
      ) : (
        <div className="space-y-3 max-w-3xl">
          {queue.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="font-semibold text-pj-slate-900">{p.full_name}</div>
                  <div className="text-sm text-pj-slate-500">
                    {p.primary_category ?? "provider"} · {p.email}
                  </div>
                  {p.flags && p.flags.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {p.flags.map((f) => (
                        <li key={f} className="text-xs font-semibold rounded-full bg-red-50 text-red-700 px-2.5 py-1">{f}</li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-2 text-xs text-pj-slate-500">Nothing suspicious found. Waiting because they joined before automatic approval.</div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={busy === p.id} onClick={() => setRejecting(p)}>
                    Reject
                  </Button>
                  <Button size="sm" disabled={busy === p.id} onClick={() => approve(p)}>
                    {busy === p.id ? "Working…" : "Approve"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {rejecting && (
        <ConfirmDialog
          title={`Reject ${rejecting.full_name}?`}
          confirmLabel="Reject"
          danger
          // The queue endpoint takes no reason, so don't pretend to record one.
          showReason={false}
          onClose={() => setRejecting(null)}
          onConfirm={async () => {
            await onReview(rejecting.id, "reject");
          }}
        >
          <p>They stay unable to bid on anything, and they drop out of this queue.</p>
          <p>They can be approved later from the Users tab if the situation changes.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
