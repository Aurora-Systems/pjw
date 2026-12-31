"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "../lib/types";
import { useFestive } from "./festive/themeStore";
import "./pocky.css";

/**
 * The phone tab bar from the app redesign: Home, Jobs, the floating + in a notch, Message,
 * Profile. Hidden on large screens (the header nav is there) and while posting a job, where the
 * sticky Continue button needs the space.
 */
const TABS: Record<string, { home: string; jobs: string; profile: string; plus: string; plusLabel: string }> = {
  customer: { home: "/dashboard", jobs: "/bookings", profile: "/account", plus: "/post-job", plusLabel: "Post a job" },
  provider: { home: "/dashboard", jobs: "/work", profile: "/profile", plus: "/work", plusLabel: "Find work" },
  corporate: { home: "/dashboard", jobs: "/hiring", profile: "/account", plus: "/hiring/new", plusLabel: "New request" },
};

const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const HOUSE =
  "M11.1 2.7 2.6 9.9c-.6.5-.2 1.4.5 1.4h1.6v8.6c0 .9.7 1.6 1.6 1.6h3.6v-5.4c0-.6.4-1 1-1h2.2c.6 0 1 .4 1 1v5.4h3.6c.9 0 1.6-.7 1.6-1.6v-8.6h1.6c.7 0 1.1-.9.5-1.4l-8.5-7.2c-.5-.4-1.3-.4-1.8 0Z";

function TabIcon({ name, on }: { name: "home" | "bag" | "chat" | "user"; on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {name === "home" && (on ? <path fill="currentColor" d={HOUSE} /> : <path {...S} d={HOUSE} />)}
      {name === "bag" && (
        <>
          <path {...S} d="M4.6 10.4c0-1 .8-1.8 1.8-1.8h11.2c1 0 1.8.8 1.8 1.8l-.8 8.8a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8z" />
          <path {...S} d="M8.6 8.6V7.4a3.4 3.4 0 0 1 6.8 0v1.2" />
          <path {...S} d="M4.9 11.2 12 14.6l7.1-3.4" />
        </>
      )}
      {name === "chat" && (
        <>
          <path {...S} d="M12 3.6c-5 0-9 3.4-9 7.6 0 2.3 1.2 4.3 3.1 5.7l-.8 3.6 4-1.9c.9.2 1.8.3 2.7.3 5 0 9-3.4 9-7.7S17 3.6 12 3.6Z" />
          <circle cx="8" cy="11.3" r="1.15" fill="currentColor" />
          <circle cx="12" cy="11.3" r="1.15" fill="currentColor" />
          <circle cx="16" cy="11.3" r="1.15" fill="currentColor" />
        </>
      )}
      {name === "user" && (
        <>
          <circle cx="12" cy="12" r="10" fill="currentColor" />
          <circle cx="12" cy="9.6" r="3.5" fill="var(--pj-surface, #fff)" />
          <path fill="var(--pj-surface, #fff)" d="M5.9 18.7c1.3-2.3 3.5-3.6 6.1-3.6s4.8 1.3 6.1 3.6A9.9 9.9 0 0 1 12 22a9.9 9.9 0 0 1-6.1-3.3Z" />
        </>
      )}
    </svg>
  );
}

export default function BottomBar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const festive = useFestive();
  const t = TABS[role];
  if (!t || pathname.startsWith("/post-job") || pathname.startsWith("/onboarding")) return null;

  const is = (href: string) => (href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href));
  const items = [
    { href: t.home, label: "Home", icon: "home" as const, on: is(t.home) },
    { href: t.jobs, label: "Jobs", icon: "bag" as const, on: is(t.jobs) || (role === "customer" && pathname.startsWith("/jobs")) },
    null,
    { href: "/messages", label: "Message", icon: "chat" as const, on: is("/messages") },
    { href: t.profile, label: "Profile", icon: "user" as const, on: is(t.profile) },
  ];

  return (
    <nav className={`pj-tabbar${festive ? " pjx-tabbar" : ""}`} aria-label="Main">
      <div className="shadow">
        <div className="bar">
          {items.map((it, i) =>
            it ? (
              <Link key={it.label} href={it.href} className={`tab ${it.on ? "on" : ""}`} aria-current={it.on ? "page" : undefined} data-tour={`nav:${it.href}`}>
                <TabIcon name={it.icon} on={it.on} />
                {it.label}
              </Link>
            ) : (
              <span key={i} aria-hidden="true" />
            )
          )}
        </div>
      </div>
      <Link href={t.plus} className="fab" aria-label={t.plusLabel}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Link>
    </nav>
  );
}
