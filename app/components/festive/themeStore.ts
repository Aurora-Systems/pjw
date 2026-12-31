"use client";

import { useSyncExternalStore } from 'react';

/*
 * The seasonal theme an admin switches on the server (GET /api/app-theme). Shared with the app
 * (pj3 src/components/festive/themeStore.ts, same file: keep them in step).
 *
 * The plain app is the default. The last answer is kept on the device, so a theme shows straight
 * away on the next start and offline, but never past its own end date. A failed check changes
 * nothing. Starting the app never waits for any of this.
 */
export type AppTheme = 'none' | 'fireworks' | 'christmas';
export type SavedTheme = { theme: AppTheme; ends_at: string | null };

export const CHECK_EVERY_MS = 5 * 60_000;
const MAX_TIMER_MS = 60 * 60_000; // long timers drift while a phone sleeps, so look again hourly

let saved: SavedTheme | null = null;
let shown: AppTheme = 'none';
let endTimer: ReturnType<typeof setTimeout> | undefined;
let serverTheme: AppTheme | null = null;
let switches = 0;
const listeners = new Set<() => void>();

/** A usable answer, or null for anything unexpected (an error page, an unknown theme, no end date). */
export function parseTheme(raw: unknown): SavedTheme | null {
  const r = raw as { theme?: unknown; ends_at?: unknown } | null;
  if (!r || typeof r !== 'object') return null;
  if (r.theme === 'none') return { theme: 'none', ends_at: null };
  if (r.theme !== 'fireworks' && r.theme !== 'christmas') return null;
  if (typeof r.ends_at !== 'string' || Number.isNaN(Date.parse(r.ends_at))) return null;
  return { theme: r.theme, ends_at: r.ends_at };
}

export function themeAt(s: SavedTheme | null, now = Date.now()): AppTheme {
  if (!s || s.theme === 'none' || !s.ends_at) return 'none';
  return now < Date.parse(s.ends_at) ? s.theme : 'none';
}

function update() {
  clearTimeout(endTimer);
  const next = themeAt(saved);
  if (next !== 'none') endTimer = setTimeout(update, Math.min(MAX_TIMER_MS, Math.max(50, Date.parse(saved!.ends_at!) - Date.now())));
  if (next === shown) return;
  shown = next;
  listeners.forEach((l) => l());
}

/** Use what the server just said. */
export function applyServerTheme(next: SavedTheme) {
  if (serverTheme !== null && serverTheme !== next.theme) switches++;
  serverTheme = next.theme;
  saved = next;
  update();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const currentTheme = (): AppTheme => shown;
/** How many times the server's theme changed while the app was open. */
export const themeSwitches = (): number => switches;

export function useAppTheme(): AppTheme {
  return useSyncExternalStore(subscribe, currentTheme, () => 'none');
}
/** Whether the Christmas decorations are up. */
export function useFestive(): boolean {
  return useAppTheme() === 'christmas';
}

export type ThemeSource = {
  load: () => Promise<string | null> | string | null;
  save: (json: string) => Promise<void> | void;
  fetchTheme: () => Promise<unknown>;
};

/** A connection that hangs must not block every later check. */
const withTimeout = <T,>(p: Promise<T>): Promise<T> =>
  Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 15_000))]);

/** Start checking: now, when the app comes back to the front, and every 5 minutes while it is open. */
export function startThemeSync({ load, save, fetchTheme }: ThemeSource): { refresh: () => Promise<void>; stop: () => void } {
  let stopped = false;
  let busy: Promise<void> | null = null;
  let answered = false;

  const refresh = () => {
    busy ??= (async () => {
      try {
        const next = parseTheme(await withTimeout(fetchTheme()));
        if (!next || stopped) return;
        answered = true;
        applyServerTheme(next);
        await save(JSON.stringify(next));
      } catch {
        /* offline or the server is down: keep what is showing, until its end date */
      } finally {
        busy = null;
      }
    })();
    return busy;
  };

  void (async () => {
    try {
      const cached = parseTheme(JSON.parse((await load()) ?? 'null'));
      if (cached && !answered && !stopped) {
        saved = cached;
        update();
      }
    } catch {
      /* no usable copy: plain app */
    }
  })();
  void refresh();

  const visible = () => document.visibilityState === 'visible';
  const timer = setInterval(() => visible() && void refresh(), CHECK_EVERY_MS);
  const onVisible = () => {
    if (!visible()) return;
    update(); // the end date may have passed while the phone slept
    void refresh();
  };
  document.addEventListener('visibilitychange', onVisible);
  return {
    refresh,
    stop: () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
  };
}

/** Tests only. */
export function resetThemeStore() {
  clearTimeout(endTimer);
  saved = null;
  shown = 'none';
  serverTheme = null;
  switches = 0;
  listeners.clear();
}
