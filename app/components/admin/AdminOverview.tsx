"use client";

import Link from "next/link";
import TryTheApp from "./TryTheApp";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/api";
import type { AdminMetrics, SafetyInbox } from "../../lib/types";
import { AAvatar, AIcon, Chip, Gauge, PageTitle, Tag, ago, type AIconName, type Tone } from "./look";

/**
 * The admin home from the 3 Dec redesign: the month's commission up top, today's numbers, a live
 * "Needs you" queue on the right, then marketplace health, jobs posted and the worker funnel.
 * Every number is real (GET /api/admin/metrics) and the page refreshes itself every minute.
 */

const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

type Need = { key: string; tone: Tone; icon: AIconName; title: string; sub: string; href: string };

function needsFrom(m: AdminMetrics, s: SafetyInbox | null, openMessages: number): Need[] {
  const out: Need[] = [];
  // Real items first, newest first, so the top of the list is a person, not a number.
  if (s) {
    for (const r of s.reports.slice(0, 2))
      out.push({ key: `r${r.id}`, tone: "red", icon: "flag", title: `Report: ${r.reported_name ?? "a user"}`, sub: `${r.reason} · by ${r.reporter_name ?? "someone"}`, href: "/admin?tab=safety" });
    for (const d of s.disputes.slice(0, 2))
      out.push({ key: `d${d.id}`, tone: "violet", icon: "scale", title: `Dispute open ${ago(d.created_at).replace(" ago", "")}`, sub: `${d.service ?? d.category ?? "Booking"}${d.amount ? ` · $${Number(d.amount)}` : ""}`, href: "/admin?tab=safety" });
    if (s.chats.length)
      out.push({ key: "chats", tone: "sun", icon: "chat", title: `${s.chats.length} flagged chat${s.chats.length === 1 ? "" : "s"}`, sub: "Phone numbers or contact details shared", href: "/admin?tab=safety" });
    if (s.reviews.length)
      out.push({ key: "reviews", tone: "violet", icon: "star", title: `${s.reviews.length} review${s.reviews.length === 1 ? "" : "s"} flagged as unfair`, sub: "The person reviewed asked us to look", href: "/admin?tab=safety" });
  }
  if (m.pending_verifications)
    out.push({ key: "appr", tone: "sun", icon: "user", title: `${m.pending_verifications} sign-up${m.pending_verifications === 1 ? "" : "s"} held for review`, sub: "Flagged by the risk check", href: "/admin?tab=verifications" });
  if (m.pending_topups)
    out.push({ key: "topups", tone: "red", icon: "card", title: `${m.pending_topups} top-up${m.pending_topups === 1 ? "" : "s"} waiting`, sub: "Paid but not yet confirmed", href: "/admin?tab=wallet" });
  if (openMessages)
    out.push({ key: "msgs", tone: "blue", icon: "help", title: `${openMessages} help request${openMessages === 1 ? "" : "s"}`, sub: "From the contact form and support", href: "/admin?tab=enquiries" });
  if (m.stale_jobs_no_offers)
    out.push({ key: "stale", tone: "slate", icon: "clock", title: `${m.stale_jobs_no_offers} job${m.stale_jobs_no_offers === 1 ? "" : "s"} with no offers for 2 days`, sub: "Worth a nudge to nearby workers", href: "/admin?tab=jobs" });
  if (m.completed_unpaid)
    out.push({ key: "unpaid", tone: "slate", icon: "briefcase", title: `${m.completed_unpaid} finished job${m.completed_unpaid === 1 ? "" : "s"} not marked paid`, sub: "The worker hasn't confirmed the cash", href: "/admin?tab=jobs" });
  return out;
}

/** Days → bars: the last 7 days one by one, or the last 4 weeks summed. */
function bars(series: { date: string; count: number }[], mode: "daily" | "weekly") {
  const pts = [...series].sort((a, b) => a.date.localeCompare(b.date));
  if (mode === "daily") {
    return pts.slice(-7).map((p) => ({
      label: new Date(p.date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short" }),
      value: p.count,
    }));
  }
  const last28 = pts.slice(-28);
  const out: { label: string; value: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const chunk = last28.slice(i * 7, i * 7 + 7);
    if (!chunk.length) continue;
    out.push({
      label: i === 3 ? "This wk" : `${new Date(chunk[0].date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`,
      value: chunk.reduce((n, p) => n + p.count, 0),
    });
  }
  return out;
}

export default function AdminOverview() {
  const [m, setM] = useState<AdminMetrics | null>(null);
  const [s, setS] = useState<SafetyInbox | null>(null);
  const [msgs, setMsgs] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<"daily" | "weekly">("weekly");

  const load = useCallback(async () => {
    const [mm, ss, ee] = await Promise.allSettled([api.adminMetrics(), api.adminSafety(), api.adminEnquiries({ limit: 1 })]);
    if (mm.status === "fulfilled") {
      setM(mm.value);
      setErr(null);
    } else setErr(mm.reason instanceof Error ? mm.reason.message : "Could not load the numbers");
    if (ss.status === "fulfilled") setS(ss.value);
    if (ee.status === "fulfilled") setMsgs(ee.value.counts?.open ?? 0);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data once on mount
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  if (!m) {
    return (
      <>
        <PageTitle title="Overview" sub={today} />
        <div className="pja-card text-center" style={{ color: "var(--a-muted)" }}>
          {err ? (
            <>
              {err}.{" "}
              <button className="pja-btn ghost sm ml-2" onClick={() => void load()}>
                Try again
              </button>
            </>
          ) : (
            "Loading the numbers…"
          )}
        </div>
      </>
    );
  }

  const needs = needsFrom(m, s, msgs);
  const month = new Date().toLocaleDateString("en-GB", { month: "long" });
  const cm = m.commission_month ?? 0;
  const diff = cm - (m.commission_prev_mtd ?? 0);
  const verifiedPct = m.providers ? (m.verified_providers / m.providers) * 100 : 0;
  const b = bars(m.jobs_series, mode);
  const maxBar = Math.max(1, ...b.map((x) => x.value));
  const f = m.funnel;
  const funnel = [
    { label: "Signed up as a worker", value: f.signed_up },
    { label: "Finished their profile", value: f.onboarded },
    { label: "Cleared to work", value: f.permitted },
    { label: "Have wallet credit", value: f.funded },
    { label: "Sent an offer", value: f.made_offer },
    { label: "Done a job", value: f.worked },
  ];
  const fmax = Math.max(1, f.signed_up);

  return (
    <>
      <PageTitle
        title="Overview"
        sub={`${today} · live, updates every minute`}
        right={
          needs.length ? (
            <Link href="/admin?tab=safety" className="pja-warn">
              ⚠ {needs.length} thing{needs.length === 1 ? "" : "s"} need{needs.length === 1 ? "s" : ""} you
            </Link>
          ) : (
            <span className="pja-ok">✓ All clear</span>
          )
        }
      />

      <TryTheApp />

      <div className="pja-grid">
        {/* Money */}
        <div className="pja-hero pja-hero-wrap">
          <div>
            <div className="k">Commission in {month}</div>
            <div className="v mt-1">{usd(cm)}</div>
            <div className="s mt-2">
              {diff >= 0 ? "+" : "−"}
              {usd(Math.abs(diff))} vs the same days last month · jobs worth {usd(Math.round(m.cash_volume))} done through PocketJobs
            </div>
          </div>
          <div className="row mt-6">
            <Link href="/admin?tab=wallet" className="pja-btn dark">
              Money
            </Link>
            <Link href="/admin?tab=jobs" className="pja-btn white">
              Jobs
            </Link>
            <Link href="/admin?tab=audit" className="pja-btn white round" aria-label="Audit trail">
              <AIcon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Today */}
        <div className="pja-stack">
          <div className="pja-card pja-stat">
            <div className="l">Jobs posted today</div>
            <div className="v">{m.jobs_today}</div>
            <div className="s">
              {m.jobs_today_no_offers ?? 0} with no offers yet · {m.jobs_7d} this week
            </div>
          </div>
          <div className="pja-card pja-stat">
            <div className="l">New sign-ups today</div>
            <div className="v">{m.new_users_today}</div>
            <div className="s">
              {m.new_users_today_customers ?? 0} clients · {m.new_users_today_providers ?? 0} workers · {m.new_users_7d} this week
            </div>
          </div>
        </div>

        {/* Needs you */}
        <div className="pja-side">
          <div className="pja-card">
            <h2 className="pja-ct">
              <span>
                Needs you <sup>{needs.length}</sup>
              </span>
              <Link href="/admin?tab=safety" className="pja-link">
                Manage <AIcon name="chev" className="h-3.5 w-3.5" />
              </Link>
            </h2>
            {needs.length === 0 ? (
              <p className="pja-mut py-6 text-center">Nothing waiting on you. Nice.</p>
            ) : (
              needs.slice(0, 7).map((n) => (
                <Link key={n.key} href={n.href} className="pja-qi">
                  <Chip tone={n.tone} icon={n.icon} />
                  <div className="main">
                    <div className="t">{n.title}</div>
                    <div className="d">{n.sub}</div>
                  </div>
                </Link>
              ))
            )}
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <div className="pja-card pja-stat">
              <div className="l">Workers ready</div>
              <div className="v">{f.funded}</div>
              <div className="s">cleared, with credit to send offers</div>
            </div>
            <div className="pja-card pja-stat">
              <div className="l">Repeat clients</div>
              <div className="v">{m.repeat_rate_pct}%</div>
              <div className="s">posted twice or more</div>
            </div>
          </div>
        </div>

        {/* Health */}
        <div className="pja-card pja-span2">
          <h2 className="pja-ct">
            Marketplace health <span className="pja-mut font-medium">all time</span>
          </h2>
          <div className="pja-gauges">
            <Gauge pct={m.fill_rate_pct} label="Jobs filled" sub="reached a hire" />
            <Gauge pct={m.offer_rate_pct} label="Jobs getting offers" sub={`${m.jobs_no_offers} never got one`} />
            <Gauge pct={verifiedPct} label="Workers cleared" sub={`${m.verified_providers} of ${m.providers}`} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Tag tone="blue">First offer in {m.median_mins_to_first_offer ? mins(m.median_mins_to_first_offer) : "—"} (median)</Tag>
            <Tag tone="green">Hired in {m.median_mins_to_hire ? mins(m.median_mins_to_hire) : "—"} (median)</Tag>
            <Tag tone="slate">{m.avg_bids_per_job} offers per job</Tag>
          </div>
        </div>

        {/* Jobs posted */}
        <div className="pja-card">
          <h2 className="pja-ct">
            Jobs posted
            <span className="pja-seg">
              <button className={mode === "daily" ? "on" : ""} onClick={() => setMode("daily")}>
                Daily
              </button>
              <button className={mode === "weekly" ? "on" : ""} onClick={() => setMode("weekly")}>
                Weekly
              </button>
            </span>
          </h2>
          <div className="pja-bars">
            {b.map((x, i) => (
              <div key={i}>
                <em>{x.value}</em>
                <i style={{ height: `${Math.max(3, (x.value / maxBar) * 78)}%` }} />
                <small>{x.label}</small>
              </div>
            ))}
          </div>
        </div>

        {/* Worker funnel */}
        <div className="pja-card">
          <h2 className="pja-ct">
            Worker funnel <span className="pja-mut font-medium">all time</span>
          </h2>
          <div className="pja-fun">
            {funnel.map((x) => (
              <div key={x.label}>
                <div className="row">
                  <span>{x.label}</span>
                  <b>{x.value}</b>
                </div>
                <div className="track">
                  <i style={{ width: `${(x.value / fmax) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Supply and demand */}
        <div className="pja-card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="pja-ct">
            Where workers are short <span className="pja-mut font-medium">by trade, most unanswered first</span>
          </h2>
          {m.supply_demand.length === 0 ? (
            <p className="pja-mut">No jobs posted yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left" style={{ color: "var(--a-muted)" }}>
                    <th className="pb-2 font-medium">Trade</th>
                    <th className="pb-2 text-right font-medium">Jobs</th>
                    <th className="pb-2 text-right font-medium">No offers</th>
                    <th className="pb-2 text-right font-medium">Workers</th>
                    <th className="pb-2 text-right font-medium">Ready to work</th>
                  </tr>
                </thead>
                <tbody>
                  {m.supply_demand.slice(0, 8).map((r) => (
                    <tr key={r.trade} style={{ borderTop: "1px solid var(--a-line)" }}>
                      <td className="py-2.5 capitalize">{r.trade.replace(/-/g, " ")}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.jobs}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.unanswered > 0 ? <Tag tone="sun">{r.unanswered}</Tag> : "0"}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.providers}</td>
                      <td className="py-2.5 text-right tabular-nums">{r.can_take_work === 0 ? <Tag tone="red">0</Tag> : r.can_take_work}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Newest people */}
        <div className="pja-card" style={{ gridColumn: "1 / -1" }}>
          <h2 className="pja-ct">
            Newest people
            <Link href="/admin?tab=users" className="pja-link">
              Everyone <AIcon name="chev" className="h-3.5 w-3.5" />
            </Link>
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {m.recent_users.slice(0, 9).map((u) => (
              <Link key={u.id} href={`/admin?tab=users&q=${encodeURIComponent(u.email || u.full_name)}`} className="pja-qi" style={{ marginBottom: 0 }}>
                <AAvatar name={u.full_name} src={u.avatar_url} />
                <div className="main">
                  <div className="t truncate">{u.full_name}</div>
                  <div className="d">
                    {u.role === "provider" ? "Worker" : u.role === "customer" ? "Client" : u.role === "corporate" ? "Business" : "Admin"} · joined {ago(u.created_at)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function mins(n: number) {
  if (n < 60) return `${Math.max(1, Math.round(n))} min`;
  if (n < 1440) return `${Math.round(n / 60)} h`;
  return `${Math.round(n / 1440)} d`;
}
