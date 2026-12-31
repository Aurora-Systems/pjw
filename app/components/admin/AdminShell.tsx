"use client";

import "./admin.css";
import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "../../lib/api";
import { useTheme } from "../../lib/theme";
import { AIcon, initials } from "./look";
import TryTheApp from "./TryTheApp";

/**
 * The admin's own frame, from the 3 Dec redesign: logo, one floating pill nav for every part of
 * the console, then theme, search, alerts and the account menu. Each section is a URL
 * (/dashboard for the overview, /admin?tab=… for the rest) so any view can be linked to.
 */

export type AdminCounts = { approvals: number; safety: number; messages: number };

export const ADMIN_NAV = [
  { key: "overview", label: "Overview", href: "/dashboard" },
  { key: "users", label: "People", href: "/admin?tab=users" },
  { key: "jobs", label: "Jobs & bookings", href: "/admin?tab=jobs" },
  { key: "verifications", label: "Approvals", href: "/admin?tab=verifications", count: "approvals" },
  { key: "safety", label: "Safety", href: "/admin?tab=safety", count: "safety" },
  { key: "wallet", label: "Money", href: "/admin?tab=wallet" },
  { key: "enquiries", label: "Messages", href: "/admin?tab=enquiries", count: "messages" },
  { key: "reach", label: "Broadcast", href: "/admin?tab=reach" },
] as const;

/** Anything that changes a count (approving, closing a report) fires this so the badges update. */
export const refreshAdminCounts = () => window.dispatchEvent(new Event("pja:counts"));

function Tabs({ counts }: { counts: AdminCounts | null }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = pathname === "/dashboard" ? "overview" : params.get("tab") || "users";
  const current = tab === "email" || tab === "push" ? "reach" : tab === "disputes" ? "safety" : tab;
  return (
    <nav className="pja-tabs" aria-label="Admin">
      <span className="dot" aria-hidden="true" />
      {ADMIN_NAV.map((n) => {
        const c = "count" in n && counts ? counts[n.count] : 0;
        return (
          <Link key={n.key} href={n.href} aria-current={current === n.key ? "page" : undefined}>
            {n.label}
            {c > 0 && <span className="pja-n">{c > 99 ? "99+" : c}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export default function AdminShell({ name, email, onLogout, children }: { name: string; email?: string | null; onLogout: () => void; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { resolved, setChoice } = useTheme();
  const [counts, setCounts] = useState<AdminCounts | null>(null);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const loadCounts = useCallback(async () => {
    const [v, s, e] = await Promise.allSettled([api.adminVerifications(), api.adminSafety(), api.adminEnquiries({ limit: 1 })]);
    setCounts({
      approvals: v.status === "fulfilled" ? v.value.queue.length : 0,
      safety:
        s.status === "fulfilled"
          ? s.value.reports.length + s.value.chats.length + s.value.reviews.length + s.value.disputes.length
          : 0,
      messages: e.status === "fulfilled" ? (e.value.counts?.open ?? 0) : 0,
    });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data once on mount
    void loadCounts();
    const t = setInterval(() => void loadCounts(), 60_000);
    const on = () => void loadCounts();
    window.addEventListener("pja:counts", on);
    return () => {
      clearInterval(t);
      window.removeEventListener("pja:counts", on);
    };
  }, [loadCounts]);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const alerts = counts ? counts.safety + counts.approvals + counts.messages : 0;

  return (
    <div className="pja">
      <div className="pja-shell">
        <header className="pja-head">
          <Link href="/dashboard" className="pja-logo">
            <Image src="/pocket_jobs_logo.png" alt="PocketJobs" width={42} height={42} />
            <span>
              Admin
            </span>
          </Link>
          <Suspense fallback={<nav className="pja-tabs" />}>
            <Tabs counts={counts} />
          </Suspense>
          <div className="pja-acts">
            <button
              className="pja-rb"
              onClick={() => setChoice(resolved === "dark" ? "light" : "dark")}
              aria-label={resolved === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={resolved === "dark" ? "Light mode" : "Dark mode"}
            >
              <AIcon name={resolved === "dark" ? "sun" : "moon"} />
            </button>
            <button className="pja-rb hide-sm" onClick={() => router.push("/admin?tab=users&focus=1")} aria-label="Find a person" title="Find a person">
              <AIcon name="search" />
            </button>
            <button className="pja-rb" onClick={() => router.push("/admin?tab=safety")} aria-label={`${alerts} things need attention`} title="Needs attention">
              <AIcon name="bell" />
              {alerts > 0 && <span className="ping" />}
            </button>
            <div className="relative" ref={menuRef}>
              <button className="pja-me" onClick={() => setMenu((m) => !m)} aria-label="Account" aria-expanded={menu}>
                {initials(name).slice(0, 1)}
              </button>
              {menu && (
                <div className="pja-menu" role="menu">
                  <div className="who">
                    <div className="font-semibold text-[14px]">{name}</div>
                    <div className="text-[12px]" style={{ color: "var(--a-muted)" }}>
                      Admin{email ? ` · ${email}` : ""}
                    </div>
                  </div>
                  <TryTheApp compact />
                  <Link href="/admin?tab=theme" role="menuitem" onClick={() => setMenu(false)}>
                    <AIcon name="sun" className="h-4 w-4" /> Seasonal theme
                  </Link>
                  <Link href="/admin?tab=audit" role="menuitem" onClick={() => setMenu(false)}>
                    <AIcon name="clock" className="h-4 w-4" /> Audit trail
                  </Link>
                  <button role="menuitem" onClick={onLogout}>
                    <AIcon name="logout" className="h-4 w-4" /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main key={pathname}>{children}</main>
      </div>
    </div>
  );
}
