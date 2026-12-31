"use client";

import { useEffect, useRef, useState } from 'react';
import { themeSwitches, useAppTheme } from './themeStore';

/*
 * Plays the fireworks once when the app is opened while the fireworks theme is on. Shared with the
 * app (keep in step). Not again on every screen, after a reload in the same visit, or after a
 * quick trip to another app; it does play again after half an hour away, or when an admin switches
 * fireworks on while the app is open. Nothing at all for people who ask for less motion.
 *
 * It sits under the update prompt (z-index 30000) and lets every tap through.
 */
const PLAYED_KEY = 'pj_fireworks_played';
export const AWAY_MS = 30 * 60_000;

let lastSwitch = 0;
function playedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(PLAYED_KEY) === '1';
  } catch {
    return lastSwitch > 0;
  }
}
function markPlayed() {
  try {
    sessionStorage.setItem(PLAYED_KEY, '1');
  } catch {
    /* storage blocked */
  }
}
const lessMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Fireworks({ isDark }: { isDark: () => boolean }) {
  const on = useAppTheme() === 'fireworks';
  const [show, setShow] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const dark = useRef(isDark);

  useEffect(() => {
    if (!on) return;
    const start = () => {
      if (lessMotion()) return;
      markPlayed();
      setShow((n) => n + 1);
    };
    const switched = themeSwitches() !== lastSwitch;
    lastSwitch = themeSwitches();
    if (switched || !playedThisVisit()) start();

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [on]);

  useEffect(() => {
    if (!on || !show || !canvas.current) return;
    const el = canvas.current;
    let stop = () => {};
    let gone = false;
    // Loaded only when there is a show, and after the first screen has painted.
    void import('./fireworksShow').then(({ playFireworks }) => {
      if (!gone) stop = playFireworks(el, { dark: dark.current(), onDone: () => setShow(0) });
    }, () => setShow(0));
    return () => {
      gone = true;
      stop();
    };
  }, [on, show]);

  if (!on || !show) return null;
  return (
    <canvas
      ref={canvas}
      key={show}
      aria-hidden="true"
      data-testid="fireworks"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 20000, pointerEvents: 'none' }}
    />
  );
}
