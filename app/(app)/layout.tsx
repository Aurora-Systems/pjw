"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "../lib/auth-context";
import { getToken } from "../lib/api";
import { Spinner } from "../components/ui";
import OnboardingTour from "../components/OnboardingTour";
import HelpBuddy from "../components/HelpBuddy";
import BottomBar from "../components/BottomBar";
import ThemeToggle from "../components/ThemeToggle";
import AdminShell from "../components/admin/AdminShell";
import { ThemeProvider } from "../lib/theme";
import type { UserRole } from "../lib/types";

const NAV: Record<UserRole, { href: string; label: string }[]> = {
  customer: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/browse", label: "Browse" },
    { href: "/post-job", label: "Post a job" },
    { href: "/jobs", label: "My jobs" },
    { href: "/bookings", label: "Bookings" },
    { href: "/messages", label: "Messages" },
    { href: "/account", label: "Account" },
  ],
  provider: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/work", label: "Find work" },
    { href: "/my-bids", label: "My offers" },
    { href: "/schedule", label: "Schedule" },
    { href: "/earnings", label: "Wallet" },
    { href: "/messages", label: "Messages" },
    { href: "/profile", label: "Profile" },
  ],
  corporate: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/hiring", label: "Hiring" },
    { href: "/hiring/new", label: "New request" },
    { href: "/messages", label: "Messages" },
    { href: "/account", label: "Account" },
  ],
  admin: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/admin", label: "Moderation" },
  ],
};

function Shell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user && !getToken()) {
      router.replace("/login");
      return;
    }
    // Every signed-in non-admin must add a profile photo first — nothing else is reachable until then.
    if (user && !user.avatar_url && user.role !== "admin") {
      if (pathname !== "/onboarding/photo") router.replace("/onboarding/photo");
      return;
    }
    // Providers must finish onboarding (trade + services) before using the app.
    if (user?.role === "provider" && !user.provider_onboarded && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  // Admins get their own console frame (the 3 Dec redesign): pill nav, overview, people, safety.
  if (user.role === "admin") {
    return (
      <AdminShell name={user.full_name} email={user.email} onLogout={logout}>
        {children}
      </AdminShell>
    );
  }

  // The wallet belongs to the person, not to the mode they are currently in: switching to client
  // mode keeps the provider_profiles row and its balance, so a client who has ever been a provider
  // must still be able to reach (and top up) their money. `has_wallet` is true whenever that row
  // exists, regardless of the current role.
  const links = [...NAV[user.role]];
  if (user.has_wallet && !links.some((l) => l.href === "/earnings")) {
    links.splice(Math.max(0, links.length - 1), 0, { href: "/earnings", label: "Wallet" });
  }

  return (
    <div className="min-h-screen bg-pj-slate-50">
      <header className="sticky top-0 z-40 bg-white border-b border-pj-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4 xl:gap-6">
            <Link href="/dashboard" className="flex shrink-0 items-center gap-2">
              <Image src="/pocket_jobs_logo.png" alt="PocketJobs" width={30} height={30} className="rounded-md" />
              <span className="text-lg font-bold text-pj-slate-900 tracking-tight hidden sm:inline">
                Pocket<span className="text-pj-blue-600">Jobs</span>
              </span>
            </Link>
            <nav className="hidden lg:flex items-center gap-1">
              {links.map((l) => {
                const active = pathname === l.href || (l.href !== "/dashboard" && pathname.startsWith(l.href));
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    data-tour={`nav:${l.href}`}
                    className={`whitespace-nowrap px-3 py-2 text-sm font-medium rounded-full transition ${active ? "text-pj-blue-700 bg-pj-blue-50" : "text-pj-slate-600 hover:text-pj-blue-600 hover:bg-pj-slate-50"}`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle className="hidden sm:inline-flex" />
            <div className="text-right hidden sm:block lg:hidden xl:block">
              <div className="max-w-[140px] truncate text-sm font-semibold text-pj-slate-900 leading-tight">{user.full_name}</div>
              <div className="text-xs text-pj-slate-400 capitalize">{user.role}</div>
            </div>
            <div className="w-9 h-9 rounded-full bg-pj-blue-600 text-white flex items-center justify-center text-sm font-bold">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            <button onClick={logout} className="whitespace-nowrap text-sm font-semibold text-pj-slate-500 hover:text-red-600 transition cursor-pointer">
              Log out
            </button>
          </div>
        </div>
        {/* mobile nav: hidden on the home screen, which has its own shortcuts and the tab bar */}
        <nav className={`${pathname === "/dashboard" ? "hidden" : "flex"} lg:hidden items-center gap-1 overflow-x-auto px-4 pb-2`}>
          {links.map((l) => {
            const active = pathname === l.href || (l.href !== "/dashboard" && pathname.startsWith(l.href));
            return (
              <Link key={l.href} href={l.href} data-tour={`nav:${l.href}`} className={`whitespace-nowrap px-3 py-1.5 text-sm font-medium rounded-full ${active ? "text-pj-blue-700 bg-pj-blue-50" : "text-pj-slate-600"}`}>
                {l.label}
              </Link>
            );
          })}
          {/* The header row has no space for the theme control on small screens. */}
          <ThemeToggle className="ml-auto shrink-0" />
        </nav>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-36 lg:pb-28">{children}</main>
      {/* Phones: the redesign tab bar with the floating + */}
      <BottomBar role={user.role} />
      {/* First-run walkthrough. Mounted here so it only appears once every gate above has passed. */}
      <OnboardingTour role={user.role} />
      {/* Pocky the porcupine, the help buddy: answers, shows people where things are, and starts jobs for them. */}
      <HelpBuddy role={user.role} name={user.full_name} />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // ThemeProvider lives here rather than in the root layout so dark mode applies to the
    // signed-in app only — the marketing site stays deliberately light.
    <ThemeProvider>
      <AuthProvider>
        <Shell>{children}</Shell>
      </AuthProvider>
    </ThemeProvider>
  );
}
