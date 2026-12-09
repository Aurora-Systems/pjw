"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import type { AdminUser, AdminUserStatus } from "../../lib/types";
import { ConfirmDialog, errText, fmtDate, money, useDebounced } from "./shared";
import { AAvatar, AIcon, PageTitle, Tag } from "./look";
import { refreshAdminCounts } from "./AdminShell";

/**
 * People, from the 3 Dec redesign: one search, pills for who to show, rounded rows, and a side
 * drawer per person with their numbers, WhatsApp / call / message, and the approve and ban
 * controls. Uses the existing admin users API (search, message, approve, ban), all audited.
 */

const LIMIT = 30;

type Filter = "all" | "customer" | "provider" | "corporate" | "unverified" | "banned";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "customer", label: "Clients" },
  { key: "provider", label: "Workers" },
  { key: "corporate", label: "Businesses" },
  { key: "unverified", label: "Not approved" },
  { key: "banned", label: "Banned" },
];

const ROLE_WORD: Record<string, string> = { customer: "Client", provider: "Worker", corporate: "Business", admin: "Admin" };

/** wa.me wants the number in international form without "+" (Zimbabwe local 07… becomes 2637…). */
const waNumber = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.startsWith("0") ? `263${d.slice(1)}` : d;
};

type Dialog =
  | { kind: "gate"; user: AdminUser; next: boolean }
  | { kind: "ban"; user: AdminUser; next: boolean }
  | { kind: "mfa-reset"; user: AdminUser };

export default function PeopleTab({
  initialQ = "",
  autoFocus = false,
  onOpenWallet,
  onOpenJobs,
}: {
  initialQ?: string;
  autoFocus?: boolean;
  onOpenWallet: (u: AdminUser) => void;
  onOpenJobs: (u: AdminUser) => void;
}) {
  const [q, setQ] = useState(initialQ);
  const [filter, setFilter] = useState<Filter>("all");
  const [offset, setOffset] = useState(0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<AdminUser | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const debouncedQ = useDebounced(q);
  const seq = useRef(0);

  useEffect(() => {
    if (autoFocus) searchRef.current?.focus();
  }, [autoFocus]);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    const role = filter === "customer" || filter === "provider" || filter === "corporate" ? filter : undefined;
    const status: AdminUserStatus = filter === "unverified" || filter === "banned" ? filter : "all";
    try {
      const res = await api.adminUsers({ q: debouncedQ || undefined, role, status, limit: LIMIT, offset });
      if (mine !== seq.current) return;
      setUsers(res.users);
      setTotal(res.total);
      setErr(null);
    } catch (e) {
      if (mine === seq.current) setErr(errText(e, "Could not load people."));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [debouncedQ, filter, offset]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data once on mount
    void load();
  }, [load]);

  const say = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 5000);
  };

  const patch = (id: string, p: Partial<AdminUser>) => {
    setUsers((l) => l.map((u) => (u.id === id ? { ...u, ...p } : u)));
    setOpen((o) => (o && o.id === id ? { ...o, ...p } : o));
  };

  return (
    <>
      <PageTitle
        title="People"
        sub="Everyone on PocketJobs. Tap a person for their jobs, money and to get in touch."
        right={
          <label className="pja-search">
            <AIcon name="search" className="h-4 w-4" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setOffset(0);
              }}
              placeholder="Search name, email or phone"
              aria-label="Search people"
            />
          </label>
        }
      />

      <div className="pja-pills" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            className={filter === f.key ? "on" : ""}
            onClick={() => {
              setFilter(f.key);
              setOffset(0);
            }}
          >
            {f.label}
          </button>
        ))}
        <span className="pja-mut ml-auto self-center">{loading ? "Loading…" : `${total.toLocaleString()} ${total === 1 ? "person" : "people"}`}</span>
      </div>

      {err && (
        <div className="pja-card mb-3" style={{ color: "var(--t-red)" }}>
          {err}{" "}
          <button className="pja-btn ghost sm ml-2" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      <div className="pja-list" style={{ opacity: loading && users.length ? 0.6 : 1 }}>
        {!loading && users.length === 0 && !err && <div className="pja-card text-center pja-mut">No one matches that.</div>}
        {users.map((u) => (
          <button key={u.id} className="r" onClick={() => setOpen(u)} style={u.banned ? { opacity: 0.65 } : undefined}>
            <div className="pja-who">
              <AAvatar name={u.full_name} src={u.avatar_url} />
              <div className="min-w-0">
                <b>{u.full_name}</b>
                <small>{u.email || u.phone || "no contact on file"}</small>
              </div>
            </div>
            <div className="pja-mut hide">
              {ROLE_WORD[u.role] ?? u.role}
              {u.city ? ` · ${u.city}` : ""}
            </div>
            <div className="pja-mut hide">
              {u.jobs_count} jobs · {u.bookings_count} bookings
            </div>
            <div>
              {u.banned ? (
                <Tag tone="red">Banned</Tag>
              ) : u.role === "provider" ? (
                u.id_verified ? (
                  <Tag tone="green">Approved</Tag>
                ) : (
                  <Tag tone="sun">Not approved</Tag>
                )
              ) : (
                <Tag tone="slate">Joined {fmtDate(u.created_at)}</Tag>
              )}
            </div>
          </button>
        ))}
      </div>

      {total > LIMIT && (
        <div className="mt-4 flex items-center justify-between">
          <span className="pja-mut">
            {offset + 1}–{Math.min(offset + LIMIT, total)} of {total.toLocaleString()}
          </span>
          <div className="flex gap-2">
            <button className="pja-btn ghost sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - LIMIT))}>
              Previous
            </button>
            <button className="pja-btn ghost sm" disabled={offset + LIMIT >= total} onClick={() => setOffset(offset + LIMIT)}>
              Next
            </button>
          </div>
        </div>
      )}

      {open && (
        <PersonDrawer
          user={open}
          onClose={() => setOpen(null)}
          onSent={say}
          onGate={(next) => setDialog({ kind: "gate", user: open, next })}
          onBan={(next) => setDialog({ kind: "ban", user: open, next })}
          onMfaReset={() => setDialog({ kind: "mfa-reset", user: open })}
          onWallet={() => onOpenWallet(open)}
          onJobs={() => onOpenJobs(open)}
        />
      )}

      {dialog?.kind === "gate" && (
        <ConfirmDialog
          title={dialog.next ? `Approve ${dialog.user.full_name} to work?` : `Revoke ${dialog.user.full_name}'s approval?`}
          confirmLabel={dialog.next ? "Approve" : "Revoke approval"}
          danger={!dialog.next}
          reasonRequired={!dialog.next}
          onClose={() => setDialog(null)}
          onConfirm={async (reason) => {
            const res = await api.adminUpdateUser(dialog.user.id, { id_verified: dialog.next, reason: reason || undefined });
            patch(dialog.user.id, { id_verified: res.user.id_verified });
            refreshAdminCounts();
            say(dialog.next ? `${dialog.user.full_name} can now send offers.` : `${dialog.user.full_name}'s approval was revoked.`);
          }}
        >
          {dialog.next ? (
            <p>They can send offers on jobs straight away. This is permission to work, not the public Verified badge (only a Didit ID check earns that).</p>
          ) : (
            <p>They can&apos;t send offers until approved again. Their existing bookings are untouched.</p>
          )}
        </ConfirmDialog>
      )}
      {dialog?.kind === "ban" && (
        <ConfirmDialog
          title={dialog.next ? `Ban ${dialog.user.full_name}?` : `Reinstate ${dialog.user.full_name}?`}
          confirmLabel={dialog.next ? "Ban this account" : "Reinstate"}
          danger={dialog.next}
          reasonRequired={dialog.next}
          onClose={() => setDialog(null)}
          onConfirm={async (reason) => {
            await api.adminBanUser(dialog.user.id, dialog.next, reason || undefined);
            patch(dialog.user.id, { banned: dialog.next });
            say(dialog.next ? `${dialog.user.full_name} is banned.` : `${dialog.user.full_name} is reinstated.`);
          }}
        >
          {dialog.next ? (
            <p>They are signed out everywhere and disappear from listings and search. Nothing is deleted; reinstating puts everything back.</p>
          ) : (
            <p>They can sign in again and reappear in listings.</p>
          )}
        </ConfirmDialog>
      )}

      {dialog?.kind === "mfa-reset" && (
        <ConfirmDialog
          title={`Reset ${dialog.user.full_name}'s two-step sign-in?`}
          confirmLabel="Reset two-step sign-in"
          danger
          reasonRequired
          onClose={() => setDialog(null)}
          onConfirm={async (reason) => {
            await api.resetAdminMfa(dialog.user.id, reason || undefined);
            say(`${dialog.user.full_name} is signed out and will set up two-step sign-in again.`);
          }}
        >
          <p>Use this only when they&apos;ve lost their phone and recovery codes. They&apos;re signed out everywhere and set up their authenticator again at their next sign-in.</p>
        </ConfirmDialog>
      )}

      {toast && (
        <div role="status" className="pja-toast">
          {toast}
        </div>
      )}
    </>
  );
}

function PersonDrawer({
  user: u,
  onClose,
  onSent,
  onGate,
  onBan,
  onMfaReset,
  onWallet,
  onJobs,
}: {
  user: AdminUser;
  onClose: () => void;
  onSent: (msg: string) => void;
  onGate: (next: boolean) => void;
  onBan: (next: boolean) => void;
  onMfaReset: () => void;
  onWallet: () => void;
  onJobs: () => void;
}) {
  const [subject, setSubject] = useState("");
  const [text, setText] = useState(`Hi ${u.full_name.split(" ")[0]},\n\n`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const send = async () => {
    const body = text.trim();
    if (body.length < 3) return setErr("Write a message first.");
    setBusy(true);
    setErr(null);
    try {
      const res = await api.adminMessageUser(u.id, { subject: subject.trim() || undefined, message: body, email: true, app: true });
      onSent(
        res.emailed
          ? `Sent to ${u.full_name} by email and in the app.`
          : res.email_on_file
            ? `Sent in the app. The email could not be sent.`
            : `Sent in the app (no email on file).`
      );
      setSubject("");
      setText(`Hi ${u.full_name.split(" ")[0]},\n\n`);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const status = u.banned ? (
    <Tag tone="red">Banned</Tag>
  ) : u.role === "provider" ? (
    u.id_verified ? (
      <Tag tone="green">Approved{u.didit_status?.toLowerCase() === "approved" ? " · ID verified" : ""}</Tag>
    ) : (
      <Tag tone="sun">Not approved</Tag>
    )
  ) : (
    <Tag tone="blue">{ROLE_WORD[u.role] ?? u.role}</Tag>
  );

  return (
    <div className="pja-drawer" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="pja-panel" role="dialog" aria-modal="true" aria-label={u.full_name}>
        <div className="flex items-center justify-between">
          <button className="pja-rb" onClick={onClose} aria-label="Close">
            <AIcon name="close" />
          </button>
          {status}
        </div>

        <div className="mt-5 flex items-center gap-3">
          <AAvatar name={u.full_name} src={u.avatar_url} size={48} />
          <div className="min-w-0">
            <div className="text-[24px] font-semibold leading-tight tracking-tight">{u.full_name}</div>
            <div className="pja-mut">
              {ROLE_WORD[u.role] ?? u.role}
              {u.city ? ` · ${u.city}` : ""} · joined {fmtDate(u.created_at)}
            </div>
          </div>
        </div>

        <div className="pja-kv">
          <div>
            <b>{u.jobs_count}</b>
            <small>jobs</small>
          </div>
          <div>
            <b>{u.bookings_count}</b>
            <small>bookings</small>
          </div>
          <div>
            <b>{u.balance !== null ? money(u.balance) : "—"}</b>
            <small>wallet</small>
          </div>
        </div>

        <div className="pja-card">
          <div className="font-semibold">Contact</div>
          <div className="pja-mut mt-2 break-words">
            {[u.email, u.phone].filter(Boolean).join(" · ") || "No email or phone on file"}
          </div>
          {u.phone && (
            <div className="mt-3 flex gap-2">
              <a className="pja-btn ghost" href={`https://wa.me/${waNumber(u.phone)}`} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
              <a className="pja-btn ghost" href={`tel:${u.phone}`}>
                Call
              </a>
            </div>
          )}
          <div className="mt-4 font-semibold">Message (email + in-app notification)</div>
          <input className="pja-in mt-2" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (optional)" maxLength={150} />
          <textarea className="pja-ta mt-2" value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} aria-label="Message" />
          {err && <div className="mt-2 text-sm" style={{ color: "var(--t-red)" }}>{err}</div>}
          <button className="pja-btn blue mt-3 w-full" onClick={send} disabled={busy}>
            {busy ? "Sending…" : "Send message"}
          </button>
          <p className="pja-mut mt-2 text-xs">Goes by email and as a notification with a push. Recorded on the audit trail.</p>
        </div>

        <div className="pja-card mt-3">
          <div className="font-semibold">Activity</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="pja-btn ghost" onClick={onJobs}>
              Jobs
            </button>
            {u.balance !== null && (
              <button className="pja-btn ghost" onClick={onWallet}>
                Wallet
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {u.role === "provider" && !u.banned && (
            <button className="pja-btn ghost" onClick={() => onGate(!u.id_verified)}>
              {u.id_verified ? "Revoke approval" : "Approve to work"}
            </button>
          )}
          {u.role === "admin" && (
            <button className="pja-btn ghost" onClick={onMfaReset}>
              Reset two-step sign-in
            </button>
          )}
          {u.role !== "admin" && (
            <button className={`pja-btn ${u.banned ? "ghost" : "danger"}`} onClick={() => onBan(!u.banned)}>
              {u.banned ? "Reinstate" : "Ban"}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
