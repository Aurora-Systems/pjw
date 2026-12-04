"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { SafetyInbox } from "../../lib/types";
import { ConfirmDialog, errText } from "./shared";
import { AIcon, Chip, PageTitle, ago, type AIconName, type Tone } from "./look";
import { refreshAdminCounts } from "./AdminShell";

/**
 * Safety, from the 3 Dec redesign: reports, flagged chats, flagged reviews and disputes in one
 * inbox. Closing an item never deletes anything; every close is on the audit trail. To act on a
 * person (message, ban, revoke) the row opens them in People.
 */

type Kind = "report" | "chat" | "review" | "dispute";
type Item = {
  kind: Kind;
  id: string;
  at: string;
  tone: Tone;
  icon: AIconName;
  title: string;
  desc: string;
  person?: string | null;
};

const FILTERS: { key: "all" | Kind; label: string }[] = [
  { key: "all", label: "All" },
  { key: "report", label: "Reports" },
  { key: "chat", label: "Flagged chats" },
  { key: "review", label: "Flagged reviews" },
  { key: "dispute", label: "Disputes" },
];

function items(s: SafetyInbox): Item[] {
  const out: Item[] = [
    ...s.reports.map((r) => ({
      kind: "report" as const,
      id: r.id,
      at: r.created_at,
      tone: "red" as const,
      icon: "flag" as const,
      title: `Report · ${r.reported_name ?? "a user"}`,
      desc: `“${r.reason}”${r.context ? ` (${r.context})` : ""} Reported by ${r.reporter_name ?? "someone"}`,
      person: r.reported_name,
    })),
    ...s.chats.map((c) => ({
      kind: "chat" as const,
      id: c.id,
      at: c.created_at,
      tone: "sun" as const,
      icon: "chat" as const,
      title: `Flagged chat · ${c.sender_name ?? "someone"} shared contact details`,
      desc: `“${c.body.length > 140 ? c.body.slice(0, 140) + "…" : c.body}”`,
      person: c.sender_name,
    })),
    ...s.reviews.map((v) => ({
      kind: "review" as const,
      id: v.id,
      at: v.created_at,
      tone: "violet" as const,
      icon: "star" as const,
      title: `Flagged review · ${v.rating}★ on ${v.subject_name ?? "a user"}`,
      desc: `${v.comment ? `“${v.comment}” ` : ""}Flagged as: ${v.flag_reason ?? "unfair"} · written by ${v.reviewer_name ?? "someone"}`,
      person: v.reviewer_name,
    })),
    ...s.disputes.map((d) => ({
      kind: "dispute" as const,
      id: d.id,
      at: d.created_at,
      tone: "violet" as const,
      icon: "scale" as const,
      title: `Dispute · ${d.service ?? d.category ?? "a booking"}`,
      desc: `${d.reason}${d.amount ? ` · $${Number(d.amount)}` : ""}`,
    })),
  ];
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export default function SafetyTab({ onOpenPerson }: { onOpenPerson: (name: string) => void }) {
  const [data, setData] = useState<SafetyInbox | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [resolving, setResolving] = useState<Item | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api.adminSafety());
      setErr(null);
    } catch (e) {
      setErr(errText(e, "Could not load the safety inbox."));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data once on mount
    void load();
  }, [load]);

  const drop = (it: Item) => {
    setData((d) =>
      d && {
        reports: it.kind === "report" ? d.reports.filter((x) => x.id !== it.id) : d.reports,
        chats: it.kind === "chat" ? d.chats.filter((x) => x.id !== it.id) : d.chats,
        reviews: it.kind === "review" ? d.reviews.filter((x) => x.id !== it.id) : d.reviews,
        disputes: it.kind === "dispute" ? d.disputes.filter((x) => x.id !== it.id) : d.disputes,
      }
    );
    refreshAdminCounts();
  };

  const act = async (it: Item, action: "dismiss" | "actioned" | "cleared" | "keep", done: string) => {
    if (it.kind === "dispute") return;
    setBusy(it.id);
    try {
      await api.adminSafetyAct({ kind: it.kind, id: it.id, action });
      drop(it);
      setToast(done);
      setTimeout(() => setToast(null), 4000);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  };

  const all = data ? items(data) : [];
  const shown = filter === "all" ? all : all.filter((i) => i.kind === filter);
  const count = (k: "all" | Kind) => (k === "all" ? all.length : all.filter((i) => i.kind === k).length);

  return (
    <>
      <PageTitle title="Safety" sub="Reports, flagged chats, flagged reviews and disputes in one inbox." />

      <div className="pja-pills">
        {FILTERS.map((f) => (
          <button key={f.key} className={filter === f.key ? "on" : ""} onClick={() => setFilter(f.key)}>
            {f.label} {data ? count(f.key) : ""}
          </button>
        ))}
      </div>

      {err && (
        <div className="pja-card mb-3" style={{ color: "var(--t-red)" }}>
          {err}{" "}
          <button className="pja-btn ghost sm ml-2" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {!data && !err && <div className="pja-card text-center pja-mut">Loading…</div>}
      {data && shown.length === 0 && (
        <div className="pja-card text-center">
          <div className="text-[18px] font-semibold">Nothing here 🎉</div>
          <div className="pja-mut mt-1">When someone reports a person, a chat shares a phone number, or a review is flagged, it lands here.</div>
        </div>
      )}

      <div className="pja-list">
        {shown.map((it) => (
          <div key={`${it.kind}${it.id}`} className="r static" style={{ gridTemplateColumns: "minmax(0,2.4fr) auto auto" }}>
            <div className="pja-who">
              <Chip tone={it.tone} icon={it.icon} />
              <div className="min-w-0">
                <b>{it.title}</b>
                <small style={{ whiteSpace: "normal" }}>{it.desc}</small>
              </div>
            </div>
            <div className="pja-acts-inline">
              {it.person && (
                <button className="pja-btn ghost sm" onClick={() => onOpenPerson(it.person!)}>
                  Open person
                </button>
              )}
              {it.kind === "report" && (
                <>
                  <button className="pja-btn ghost sm" disabled={busy === it.id} onClick={() => act(it, "actioned", "Marked as dealt with.")}>
                    Dealt with
                  </button>
                  <button className="pja-btn ghost sm" disabled={busy === it.id} onClick={() => act(it, "dismiss", "Report dismissed.")}>
                    Dismiss
                  </button>
                </>
              )}
              {it.kind === "chat" && (
                <button className="pja-btn ghost sm" disabled={busy === it.id} onClick={() => act(it, "cleared", "Chat cleared.")}>
                  Looks fine
                </button>
              )}
              {it.kind === "review" && (
                <button className="pja-btn ghost sm" disabled={busy === it.id} onClick={() => act(it, "keep", "Review kept, flag removed.")}>
                  Keep review
                </button>
              )}
              {it.kind === "dispute" && (
                <button className="pja-btn blue sm" onClick={() => setResolving(it)}>
                  Resolve
                </button>
              )}
            </div>
            <div className="pja-mut pja-right whitespace-nowrap hide">{ago(it.at)}</div>
          </div>
        ))}
      </div>

      {resolving && (
        <ConfirmDialog
          title="Mark this dispute resolved?"
          confirmLabel="Resolve"
          showReason={false}
          onClose={() => setResolving(null)}
          onConfirm={async () => {
            await api.resolveDispute(resolving.id);
            drop(resolving);
          }}
        >
          <p className="font-semibold">{resolving.desc}</p>
          <p>Resolving closes the ticket and tells both people. It moves no money on its own; if a refund is owed, do it under Money.</p>
        </ConfirmDialog>
      )}

      {toast && (
        <div role="status" className="pja-toast">
          <AIcon name="check" className="mr-1 inline h-4 w-4" /> {toast}
        </div>
      )}
    </>
  );
}
