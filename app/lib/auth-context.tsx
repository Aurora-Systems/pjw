"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, clearToken, signOutThisDevice } from "./api";
import { backToAdmin, testingFromAdmin } from "./testSession";
import type { User } from "./types";

interface AuthValue {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api.me();
      setUser(user);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = useCallback(() => {
    // Logging out of an admin test account goes back to the admin, not to the sign-in page.
    if (testingFromAdmin()) {
      backToAdmin();
      return;
    }
    setUser(null);
    // End this device's session on the server as well, then go to sign-in.
    void signOutThisDevice().finally(() => {
      window.location.href = "/login";
    });
  }, []);

  return <Ctx.Provider value={{ user, loading, refresh, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
