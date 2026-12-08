"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { api } from "../lib/api";
import { useTheme, type ThemeChoice } from "../lib/theme";
import { Avatar } from "./ui";
import { ThemeSwitch } from "./ThemeToggle";
import type { User } from "../lib/types";
import { FestiveBadge, FestiveRibbon } from "./festive/Festive";

/**
 * The app's top ribbon: logo badge, every page inside one white pill (live dot, dark pill for the
 * current page, count badges), then the theme switch, search, updates bell and the avatar menu.
 * On phones the pill becomes a scrolling row under the top bar (hidden on the home screen, which
 * has its own shortcuts and the tab bar).
 */
type NavLink = { href: string; label: string };
type Update = { href: string; text: string; sub?: string };

const LIVE: Record<string, string> = {
  confirmed: "is booked",
  on_the_way: "is on the way",
  arrived: "has arrived",
  in_progress: "is working on it",
};

function useOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const down = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOut();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onOut();
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [ref, onOut, on]);
}

export default function AppHeader({ user, links, onLogout }: { user: User; links: NavLink[]; onLogout: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { choice, setChoice } = useTheme();
  const [badges, setBadges] = useState<Record<string, number>>({});
  const [updates, setUpdates] = useState<Update[]>([]);
  const [online, setOnline] = useState(true);
  const [menu, setMenu] = useState<null | "search" | "bell" | "me">(null);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, () => setMenu(null), menu !== null);

  // The desktop pill sits between the logo and the buttons on the right. With many pages (a
  // worker with a wallet has eight) it can be wider than that gap on laptop screens and would
  // slide under the theme switch, so it is measured: when it doesn't fit, the pages move to the
  // scrolling row under the bar (the same row phones use) instead.
  const slot = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const el = slot.current;
    if (!el) return;
    const check = () => {
      const nav = el.firstElementChild as HTMLElement | null;
      setFits(!nav || nav.scrollWidth <= el.clientWidth + 1);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [links.length]);

  // Counts for the badges and the bell, refreshed as the person moves around the app.
  useEffect(() => {
    let alive = true;
    if (user.role === "provider") {
      api
        .providerDashboard()
        .then((d) => {
          if (!alive) return;
          setBadges({ "/my-bids": d.bids_out, "/schedule": d.active });
          setOnline(d.profile?.available !== false);
          const u: Update[] = [];
          if (d.active) u.push({ href: "/schedule", text: `${d.active} active ${d.active === 1 ? "job" : "jobs"}`, sub: "See your schedule" });
          if (d.bids_out) u.push({ href: "/my-bids", text: `${d.bids_out} ${d.bids_out === 1 ? "offer is" : "offers are"} waiting for an answer`, sub: "My offers" });
          setUpdates(u);
        })
        .catch(() => undefined);
    } else if (user.role === "customer") {
      api
        .bookings()
        .then(({ bookings }) => {
          if (!alive) return;
          const live = bookings.filter((b) => b.status in LIVE);
          setBadges({ "/bookings": live.length });
          setUpdates(
            live.slice(0, 4).map((b) => ({
              href: `/bookings/${b.id}`,
              text: `${b.counterparty_name?.split(" ")[0] ?? "Your worker"} ${LIVE[b.status]}`,
              sub: b.service,
            }))
          );
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [user.role, pathname]);

  // Close menus when the page changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on navigation
    setMenu(null);
  }, [pathname]);

  const isOn = (href: string) => pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
  const searchPath = user.role === "provider" ? "/work" : "/browse";
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const t = q.trim();
    router.push(t ? `${searchPath}?q=${encodeURIComponent(t)}` : searchPath);
    setQ("");
    setMenu(null);
  };

  const pill = (mobile: boolean) => (
    <nav className={`pj-ribbon-pill ${mobile ? "is-mobile" : ""}`} aria-label="Main">
      <span className={`pj-ribbon-dot ${online ? "" : "is-off"}`} title={online ? "You're visible on PocketJobs" : "You're hidden from clients"} aria-hidden="true" />
      {links.map((l) => {
        const on = isOn(l.href);
        const n = badges[l.href] ?? 0;
        return (
          <Link key={l.href} href={l.href} data-tour={`nav:${l.href}`} aria-current={on ? "page" : undefined} className={`pj-ribbon-link ${on ? "is-on" : ""}`}>
            {l.label}
            {n > 0 && <span className="pj-ribbon-badge">{n > 9 ? "9+" : n}</span>}
          </Link>
        );
      })}
    </nav>
  );

  const THEMES: { v: ThemeChoice; l: string }[] = [
    { v: "light", l: "Light" },
    { v: "dark", l: "Dark" },
    { v: "system", l: "Auto" },
  ];

  return (
    <header className="pj-ribbon sticky top-0 z-40">
      <div ref={box} className="mx-auto flex h-[76px] max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5" aria-label="PocketJobs home">
          <span className="pj-ribbon-logo relative">
            <Image src="/pocket_jobs_logo.png" alt="" width={30} height={30} />
            <FestiveBadge />
          </span>
          <span className="hidden text-[19px] font-bold tracking-tight text-pj-slate-900 sm:inline xl:inline lg:hidden">
            Pocket<span className="font-semibold text-pj-slate-500">Jobs</span>
          </span>
        </Link>

        <div ref={slot} className={`hidden min-w-0 flex-1 justify-center overflow-hidden lg:flex ${fits ? "" : "invisible"}`} aria-hidden={fits ? undefined : true}>
          {pill(false)}
        </div>
        <div className="flex-1 lg:hidden" />

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <ThemeSwitch className="hidden sm:block" />

          <div className="relative">
            <button type="button" className="pj-ribbon-btn" aria-label="Search" aria-expanded={menu === "search"} onClick={() => setMenu(menu === "search" ? null : "search")}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </button>
            {menu === "search" && (
              <form onSubmit={go} className="pj-ribbon-pop right-0 w-[min(88vw,360px)] p-2">
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={user.role === "provider" ? "Search jobs, areas, trades" : "Search workers or trades"}
                  aria-label="Search"
                  className="w-full rounded-full bg-pj-slate-50 px-4 py-3 text-[16px] text-pj-slate-900 outline-none ring-1 ring-pj-slate-200 focus:ring-pj-blue-400"
                />
              </form>
            )}
          </div>

          <div className="relative">
            <button type="button" className="pj-ribbon-btn" aria-label={`Updates${updates.length ? ` (${updates.length})` : ""}`} aria-expanded={menu === "bell"} onClick={() => setMenu(menu === "bell" ? null : "bell")}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
              {updates.length > 0 && <span className="pj-ribbon-ping" aria-hidden="true" />}
            </button>
            {menu === "bell" && (
              <div className="pj-ribbon-pop right-0 w-[min(88vw,320px)] p-2">
                <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-pj-slate-400">Updates</div>
                {updates.length === 0 ? (
                  <p className="px-3 pb-3 pt-1 text-sm text-pj-slate-500">You&apos;re all caught up.</p>
                ) : (
                  updates.map((u) => (
                    <Link key={u.href + u.text} href={u.href} className="block rounded-2xl px-3 py-2.5 hover:bg-pj-slate-50">
                      <span className="block font-semibold text-pj-slate-900">{u.text}</span>
                      {u.sub && <span className="block truncate text-sm text-pj-slate-500">{u.sub}</span>}
                    </Link>
                  ))
                )}
                <Link href="/messages" className="mt-1 block rounded-2xl px-3 py-2.5 text-sm font-semibold text-pj-blue-600 hover:bg-pj-blue-50">
                  Open messages →
                </Link>
              </div>
            )}
          </div>

          <div className="relative">
            <button type="button" className="pj-ribbon-me" aria-label="Your account" aria-expanded={menu === "me"} onClick={() => setMenu(menu === "me" ? null : "me")}>
              <Avatar name={user.full_name} src={user.avatar_url} size={44} />
            </button>
            {menu === "me" && (
              <div className="pj-ribbon-pop right-0 w-64 p-2">
                <div className="px-3 pb-2 pt-2">
                  <div className="truncate font-bold text-pj-slate-900">{user.full_name}</div>
                  <div className="text-sm capitalize text-pj-slate-500">{user.role === "provider" ? "Worker" : user.role === "customer" ? "Client" : user.role}</div>
                </div>
                <Link href={user.role === "provider" ? "/profile" : "/account"} className="block rounded-2xl px-3 py-2.5 font-medium text-pj-slate-800 hover:bg-pj-slate-50">
                  {user.role === "provider" ? "My profile" : "Account"}
                </Link>
                <div className="mt-1 border-t border-pj-slate-100 px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-pj-slate-400">Appearance</div>
                <div className="flex gap-1 px-2 pb-2">
                  {THEMES.map((t) => (
                    <button
                      key={t.v}
                      type="button"
                      onClick={() => setChoice(t.v)}
                      className={`flex-1 rounded-xl px-2 py-2 text-xs font-semibold transition ${choice === t.v ? "bg-pj-blue-600 text-white" : "bg-pj-slate-50 text-pj-slate-600 hover:bg-pj-slate-100"}`}
                    >
                      {t.l}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={onLogout} className="mt-1 block w-full rounded-2xl border-t border-pj-slate-100 px-3 py-2.5 text-left font-semibold text-red-600 hover:bg-red-50">
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {pathname !== "/dashboard" && <div className={`-mt-2 overflow-x-auto px-4 pb-2 ${fits ? "lg:hidden" : ""}`}>{pill(true)}</div>}
      {/* Desktop with too many pages for the bar: same row, also on the dashboard (no tab bar there). */}
      {pathname === "/dashboard" && !fits && <div className="-mt-2 hidden overflow-x-auto px-4 pb-2 lg:block">{pill(true)}</div>}
      <FestiveRibbon />
    </header>
  );
}
