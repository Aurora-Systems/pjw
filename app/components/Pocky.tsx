"use client";

import { useEffect, useRef, useState } from "react";
import "./pocky.css";

/**
 * Pocky the porcupine, the PocketJobs helper. Drawn in SVG so it can blink, breathe, wiggle its
 * quills and curl up into a ball when it rolls to a new spot.
 */
const QUILLS = Array.from({ length: 15 }, (_, i) => -172 + i * 11.5); // degrees, over the back

export function PockyFace({ curled = false, className = "" }: { curled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={`pocky-svg ${curled ? "is-curled" : ""} ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="pk-body" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#B77A4E" />
          <stop offset="1" stopColor="#7A4A2A" />
        </radialGradient>
        <linearGradient id="pk-quill" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#5B3820" />
          <stop offset=".75" stopColor="#3B2416" />
          <stop offset="1" stopColor="#F3E3CC" />
        </linearGradient>
        <radialGradient id="pk-face" cx="50%" cy="40%" r="70%">
          <stop offset="0" stopColor="#FFF1DF" />
          <stop offset="1" stopColor="#F2D3B0" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="93" rx="26" ry="4" fill="rgba(15,23,42,.18)" className="pk-shadow" />
      <g className="pk-body">
        <g className="pk-quills">
          {QUILLS.map((a) => {
            const r = (a * Math.PI) / 180;
            const bx = 50 + Math.cos(r) * 30;
            const by = 56 + Math.sin(r) * 30;
            const tx = 50 + Math.cos(r) * 47;
            const ty = 56 + Math.sin(r) * 47;
            const px = -Math.sin(r) * 5.5;
            const py = Math.cos(r) * 5.5;
            return <path key={a} d={`M${bx + px} ${by + py}L${tx} ${ty}L${bx - px} ${by - py}Z`} fill="url(#pk-quill)" />;
          })}
        </g>
        <circle cx="50" cy="58" r="33" fill="url(#pk-body)" />
        <ellipse cx="50" cy="66" rx="25" ry="21" fill="url(#pk-face)" className="pk-facepatch" />
        <g className="pk-eyes">
          <g className="pk-eye">
            <ellipse cx="40.5" cy="60" rx="4.6" ry="5.4" fill="#1E1410" />
            <circle cx="42" cy="58" r="1.7" fill="#fff" />
          </g>
          <g className="pk-eye">
            <ellipse cx="59.5" cy="60" rx="4.6" ry="5.4" fill="#1E1410" />
            <circle cx="61" cy="58" r="1.7" fill="#fff" />
          </g>
        </g>
        <path className="pk-closed" d="M36 61q4.5 3 9 0M55 61q4.5 3 9 0" stroke="#1E1410" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <ellipse cx="33.5" cy="69" rx="4.2" ry="2.6" fill="#F59E8B" opacity=".75" />
        <ellipse cx="66.5" cy="69" rx="4.2" ry="2.6" fill="#F59E8B" opacity=".75" />
        <ellipse cx="50" cy="67" rx="3.6" ry="2.7" fill="#2A1B12" />
        <path d="M45.5 72q4.5 4 9 0" stroke="#2A1B12" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* PocketJobs blue scarf */}
        <path d="M24 78q26 13 52 0l-2 6q-24 11-48 0z" fill="#1A7FF5" />
        <path d="M60 83l7 9-9-2z" fill="#1565D8" />
        <ellipse cx="38" cy="91" rx="6" ry="3.2" fill="#6B4024" className="pk-foot" />
        <ellipse cx="62" cy="91" rx="6" ry="3.2" fill="#6B4024" className="pk-foot" />
      </g>
    </svg>
  );
}

type Pos = { x: number; y: number };
const SIZE = 66;
const KEY = "pj_pocky_pos";

/**
 * The floating Pocky button. It sits on the side of the screen, and every so often it curls up
 * and rolls to a new spot. Drag it anywhere; tap it to open the chat. Stays still for people who
 * ask for reduced motion, and whenever the chat is open.
 */
export function PockyBall({
  open,
  onTap,
  avoidBottom,
  talking,
}: {
  open: boolean;
  onTap: () => void;
  avoidBottom: number;
  talking: boolean;
}) {
  const [pos, setPos] = useState<Pos | null>(null);
  const [rolling, setRolling] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [tip, setTip] = useState<string | null>(null);
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const posRef = useRef<Pos | null>(null);
  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const clamp = (p: Pos): Pos => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return { x: Math.min(Math.max(8, p.x), w - SIZE - 8), y: Math.min(Math.max(80, p.y), h - SIZE - avoidBottom) };
  };

  // Start where the person last left Pocky, or bottom right.
  useEffect(() => {
    let start: Pos | null = null;
    try {
      const s = localStorage.getItem(KEY);
      if (s) start = JSON.parse(s) as Pos;
    } catch {
      /* storage blocked: use the default */
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the window size once on mount
    setPos(clamp(start ?? { x: w - SIZE - 14, y: h - SIZE - avoidBottom - 10 }));
    const onResize = () => setPos((p) => (p ? clamp(p) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avoidBottom]);

  // Roam: every 16-26 seconds curl up and roll to the other side or a new height.
  useEffect(() => {
    if (open || dragging || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setTimeout>;
    const go = () => {
      t = setTimeout(() => {
        const p = posRef.current;
        if (p && document.visibilityState === "visible") {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const leftSide = p.x > w / 2;
          const next = clamp({ x: leftSide ? 12 : w - SIZE - 12, y: 120 + Math.random() * Math.max(40, h - 260 - avoidBottom) });
          setRolling(true);
          setPos(next);
          setTimeout(() => setRolling(false), 1500);
        }
        go();
      }, 16000 + Math.random() * 10000);
    };
    go();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dragging, avoidBottom]);

  // A friendly hello once per visit.
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("pj_pocky_hi") === "1";
      sessionStorage.setItem("pj_pocky_hi", "1");
    } catch {
      /* ignore */
    }
    if (seen) return;
    const a = setTimeout(() => setTip("Hi, I'm Pocky! Tap me if you need a hand."), 2500);
    const b = setTimeout(() => setTip(null), 9000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  if (!pos) return null;

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, sx: e.clientX, sy: e.clientY, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) {
      d.moved = true;
      setDragging(true);
      setTip(null);
    }
    if (d.moved) setPos(clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy }));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      setTip(null);
      onTap();
      return;
    }
    setDragging(false);
    // Snap to the nearest side so Pocky never sits over the middle of the page.
    const w = window.innerWidth;
    const p = posRef.current!;
    const snapped = clamp({ x: p.x + SIZE / 2 < w / 2 ? 12 : w - SIZE - 12, y: p.y });
    setPos(snapped);
    try {
      localStorage.setItem(KEY, JSON.stringify(snapped));
    } catch {
      /* ignore */
    }
  };

  const onLeft = pos.x < (typeof window !== "undefined" ? window.innerWidth / 2 : 0);

  return (
    <div
      className={`pocky-ball ${rolling ? "is-rolling" : ""} ${dragging ? "is-dragging" : ""} ${open ? "is-open" : ""} ${talking ? "is-talking" : ""}`}
      style={{ left: pos.x, top: pos.y, width: SIZE, height: SIZE }}
    >
      {tip && !open && (
        <div className={`pocky-tip ${onLeft ? "on-left" : ""}`} role="status">
          {tip}
        </div>
      )}
      <button
        type="button"
        data-tour="help"
        aria-label={open ? "Close Pocky" : "Ask Pocky for help"}
        aria-expanded={open}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onTap();
          }
        }}
        className="pocky-btn"
      >
        <PockyFace curled={rolling} />
      </button>
    </div>
  );
}
