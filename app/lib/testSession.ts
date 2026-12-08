"use client";

import { getToken, setToken } from "./api";

/**
 * The browser side of admin test accounts (server: /api/admin/test-session, lib/testAccounts.ts).
 * While an admin is testing, their own session waits in ADMIN_KEY and the test account's session is
 * the normal one, so the whole app behaves exactly as it does for that client or provider.
 * "Back to admin" (or logging out of the test account) puts the admin's session back.
 */
const ADMIN_KEY = "pj_admin_token";

export function testingFromAdmin(): boolean {
  if (typeof window === "undefined") return false;
  return !!window.localStorage.getItem(ADMIN_KEY);
}

/** Sign into the admin's own test client or test service provider, then open the app. */
export async function openAs(as: "customer" | "provider"): Promise<void> {
  const adminToken = window.localStorage.getItem(ADMIN_KEY) ?? getToken();
  if (!adminToken) throw new Error("Sign in as an admin first.");
  const res = await fetch("/api/admin/test-session", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ as }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.token) throw new Error(data?.error || "Could not open the test account.");
  window.localStorage.setItem(ADMIN_KEY, adminToken);
  setToken(data.token);
  window.location.href = "/dashboard";
}

/** Leave the test account and return to the admin console. */
export function backToAdmin(): void {
  const t = window.localStorage.getItem(ADMIN_KEY);
  if (t) {
    setToken(t);
    window.localStorage.removeItem(ADMIN_KEY);
  }
  window.location.href = "/dashboard";
}
