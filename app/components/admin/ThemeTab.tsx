"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import Button from "../Button";
import { inputClass } from "../ui";
import { applyServerTheme, type AppTheme, type SavedTheme } from "../festive/themeStore";
import { ErrorNote, FilterPills, errText } from "./shared";

const OPTIONS: { value: AppTheme; label: string }[] = [
  { value: "fireworks", label: "Fireworks" },
  { value: "christmas", label: "Christmas" },
  { value: "none", label: "Off" },
];
const WHAT: Record<AppTheme, string> = {
  fireworks: "A 4-second fireworks show when someone opens the app or the website.",
  christmas: "Snow, garlands, presents and Pocky's Santa hat everywhere.",
  none: "The plain PocketJobs look.",
};

/** Harare is UTC+2 all year. */
const harareDay = (t: string | number) => new Date(new Date(t).getTime() + 2 * 3600_000).toISOString().slice(0, 10);
const niceDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Harare" });

/** The seasonal theme of the phone apps and the website. */
export default function ThemeTab() {
  const [live, setLive] = useState<SavedTheme | null>(null);
  const [theme, setTheme] = useState<AppTheme>("none");
  const [day, setDay] = useState("");
  const [today] = useState(() => harareDay(Date.now()));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api
      .adminAppTheme()
      .then((r) => {
        setLive(r.live);
        setTheme(r.live.theme);
        if (r.setting?.ends_at && new Date(r.setting.ends_at) > new Date()) setDay(harareDay(r.setting.ends_at));
      })
      .catch((e) => setErr(errText(e)));
  }, []);

  const save = async () => {
    setBusy(true);
    setErr(null);
    setSaved(false);
    try {
      const r = await api.setAppTheme(theme === "none" ? { theme } : { theme, ends_at: `${day}T23:59:00+02:00` });
      setLive(r.live);
      applyServerTheme(r.live);
      setSaved(true);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      {err && <ErrorNote>{err}</ErrorNote>}
      <p className="text-sm text-pj-slate-500">
        {!live ? "Loading…" : live.theme === "none" ? "Nothing is showing now." : `Showing now: ${live.theme === "fireworks" ? "Fireworks" : "Christmas"}, until ${niceDay(live.ends_at!)} 23:59 Harare time.`}
      </p>
      <FilterPills options={OPTIONS} value={theme} onChange={setTheme} />
      <p className="text-sm text-pj-slate-700">{WHAT[theme]}</p>
      {theme !== "none" && (
        <label className="block">
          <span className="block text-sm font-semibold text-pj-slate-700 mb-1">Last day (ends 23:59, Harare time)</span>
          <input type="date" value={day} min={today} onChange={(e) => setDay(e.target.value)} className={inputClass} />
        </label>
      )}
      <Button disabled={busy || !live || (theme !== "none" && !day)} onClick={save}>
        {busy ? "Saving…" : "Save theme"}
      </Button>
      {saved && <p role="status" className="text-sm text-pj-slate-500">Saved. Open apps and pages change within 5 minutes.</p>}
    </div>
  );
}
