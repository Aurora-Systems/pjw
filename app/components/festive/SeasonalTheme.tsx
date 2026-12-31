"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Fireworks } from "./Fireworks";
import { startThemeSync } from "./themeStore";

const KEY = "pj_app_theme";
const isDark = () => document.documentElement.getAttribute("data-pj-theme") === "dark";

/** Follows the seasonal theme an admin sets (GET /api/app-theme), on every page of the website. */
export default function SeasonalTheme() {
  const admin = usePathname().startsWith("/admin");
  useEffect(() => {
    const sync = startThemeSync({
      load: () => localStorage.getItem(KEY),
      save: (json) => localStorage.setItem(KEY, json),
      fetchTheme: async () => {
        const res = await fetch("/api/app-theme", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      },
    });
    return sync.stop;
  }, []);
  return admin ? null : <Fireworks isDark={isDark} />;
}
