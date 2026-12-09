"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthProvider, useAuth } from "../lib/auth-context";
import { getToken } from "../lib/api";
import { Spinner } from "../components/ui";
import OnboardingTour from "../components/OnboardingTour";
import HelpBuddy from "../components/HelpBuddy";
import BottomBar from "../components/BottomBar";
import AppHeader from "../components/AppHeader";
import TestingBar from "../components/TestingBar";
import { FestiveScreen } from "../components/festive/Festive";
import AdminShell from "../components/admin/AdminShell";
import { AdminMfaGate, AdminMfaSetupBanner } from "../components/admin/AdminMfa";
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
  const { user, loading, logout, refresh } = useAuth();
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
    // Two-step sign-in: no console until the authenticator code check has passed.
    if (user.admin_mfa?.pending) {
      return <AdminMfaGate enrolled={user.admin_mfa.enrolled} email={user.email} onDone={refresh} onLogout={logout} />;
    }
    return (
      <AdminShell name={user.full_name} email={user.email} onLogout={logout}>
        {user.admin_mfa && !user.admin_mfa.enrolled && <AdminMfaSetupBanner onDone={refresh} />}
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
      <TestingBar role={user.role} />
      <AppHeader user={user} links={links} onLogout={logout} />
      <FestiveScreen />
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
