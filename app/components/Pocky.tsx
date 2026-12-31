"use client";

import { useFestive } from "./festive/themeStore";
import { useEffect, useRef, useState } from "react";
import "./pocky.css";

/**
 * Pocky the porcupine, the PocketJobs helper. The character art lives in public/pocky (one image
 * per pose, recoloured to the app blue of the + button and header, #1A7FF5). Pocky switches poses to look alive:
 * glancing around, blinking, winking, facing the way she rolls, curling into a quill ball while
 * rolling, thinking while she works out an answer, and dozing off when nobody needs her.
 */
export type PockyPose =
  | "front"
  | "front-left"
  | "front-right"
  | "left"
  | "right"
  | "back"
  | "look-up"
  | "happy"
  | "excited-left"
  | "excited-right"
  | "sleepy"
  | "wink"
  | "surprised"
  | "thinking"
  | "shy";

const POSES: PockyPose[] = [
  "front",
  "front-left",
  "front-right",
  "left",
  "right",
  "back",
  "look-up",
  "happy",
  "excited-left",
  "excited-right",
  "sleepy",
  "wink",
  "surprised",
  "thinking",
  "shy",
];

/** A still Pocky, for cards and the chat header. */
export function PockyFace({ pose = "front", className = "" }: { pose?: PockyPose; className?: string }) {
  const dir = useFestive() ? "/pocky-xmas/" : "/pocky/";
  // eslint-disable-next-line @next/next/no-img-element -- tiny local sprite, no optimisation needed
  return <img src={`${dir}${pose}.webp`} alt="" draggable={false} className={`pocky-img ${className}`} />;
}

type Pos = { x: number; y: number };
const SIZE = 74;
const KEY = "pj_pocky_pos";
const NAP_AFTER = 45000;

/**
 * The floating Pocky. She sits at the side of the screen, fidgets, and every so often curls into a
 * ball and rolls to a new spot. Drag her anywhere; tap her to open the chat. She stays put for
 * people who ask for reduced motion, and whenever the chat is open.
 */
export function PockyBall({
  open,
  onTap,
  avoidBottom,
  mood = "idle",
}: {
  open: boolean;
  onTap: () => void;
  avoidBottom: number;
  mood?: "idle" | "thinking" | "talking";
}) {
  const [pos, setPos] = useState<Pos | null>(null);
  const dir = useFestive() ? "/pocky-xmas/" : "/pocky/";
  const [rolling, setRolling] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [flashPose, setFlashPose] = useState<PockyPose | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const posRef = useRef<Pos | null>(null);
  const flashT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const still = useRef(false);

  useEffect(() => {
    posRef.current = pos;
  }, [pos]);

  const flash = (p: PockyPose, ms: number) => {
    if (flashT.current) clearTimeout(flashT.current);
    setFlashPose(p);
    flashT.current = setTimeout(() => setFlashPose(null), ms);
  };

  const clamp = (p: Pos): Pos => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return { x: Math.min(Math.max(8, p.x), w - SIZE - 8), y: Math.min(Math.max(80, p.y), h - SIZE - avoidBottom) };
  };

  // Start where the person last left Pocky, or bottom right.
  useEffect(() => {
    still.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    setPos(clamp(start ?? { x: w - SIZE - 12, y: h - SIZE - avoidBottom - 10 }));
    const onResize = () => setPos((p) => (p ? clamp(p) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avoidBottom]);

  // Fidget: blink, wink, glance towards the middle of the screen or up at the page.
  useEffect(() => {
    if (open || dragging || rolling || sleeping || still.current) return;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      t = setTimeout(() => {
        const onLeft = (posRef.current?.x ?? 0) < window.innerWidth / 2;
        const r = Math.random();
        if (r < 0.45) flash("shy", 160); // blink
        else if (r < 0.62) flash("wink", 900);
        else if (r < 0.85) flash(onLeft ? "front-right" : "front-left", 1600);
        else flash("look-up", 1400);
        tick();
      }, 3200 + Math.random() * 3800);
    };
    tick();
    return () => clearTimeout(t);
  }, [open, dragging, rolling, sleeping]);

  // Roam: every 16-26 seconds face the way she is going, curl up, roll there, land happy.
  useEffect(() => {
    if (open || dragging || sleeping || still.current) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
    const go = () => {
      later(() => {
        const p = posRef.current;
        if (p && document.visibilityState === "visible") {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const toLeft = p.x > w / 2;
          const next = clamp({ x: toLeft ? 12 : w - SIZE - 12, y: 120 + Math.random() * Math.max(40, h - 260 - avoidBottom) });
          const face: PockyPose = toLeft ? "left" : "right";
          setTip(null);
          flash(face, 450);
          later(() => {
            setRolling(true);
            setPos(next);
          }, 400);
          later(() => {
            setRolling(false);
            flash(face, 300);
          }, 1900);
          later(() => flash(toLeft ? "happy" : "excited-right", 900), 2200);
        }
        go();
      }, 16000 + Math.random() * 10000);
    };
    go();
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dragging, sleeping, avoidBottom]);

  // Doze off when nobody has touched the page for a while; wake (surprised) on any activity.
  useEffect(() => {
    if (open) return;
    let asleep = false;
    const nap = () => {
      asleep = true;
      setSleeping(true);
    };
    let t = setTimeout(nap, NAP_AFTER);
    const wake = () => {
      clearTimeout(t);
      if (asleep) {
        asleep = false;
        setSleeping(false);
        flash("surprised", 700);
      }
      t = setTimeout(nap, NAP_AFTER);
    };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    return () => {
      clearTimeout(t);
      evs.forEach((e) => window.removeEventListener(e, wake));
    };
     
  }, [open]);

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

  useEffect(
    () => () => {
      if (flashT.current) clearTimeout(flashT.current);
    },
    []
  );

  if (!pos) return null;

  const onLeft = pos.x < (typeof window !== "undefined" ? window.innerWidth / 2 : 0);
  let pose: PockyPose = "front";
  if (dragging) pose = "surprised";
  else if (rolling) pose = "back";
  else if (flashPose) pose = flashPose;
  else if (open) pose = mood === "thinking" ? "thinking" : mood === "talking" ? "happy" : "front";
  else if (sleeping) pose = "sleepy";
  else if (tip) pose = onLeft ? "excited-right" : "happy";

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
      setSleeping(false);
      if (!open) flash("happy", 500);
      onTap();
      return;
    }
    setDragging(false);
    // Snap to the nearest side so Pocky never sits over the middle of the page.
    const w = window.innerWidth;
    const p = posRef.current ?? pos;
    const snapped = clamp({ x: p.x + SIZE / 2 < w / 2 ? 12 : w - SIZE - 12, y: p.y });
    setPos(snapped);
    flash("shy", 900);
    try {
      localStorage.setItem(KEY, JSON.stringify(snapped));
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className={`pocky-ball ${rolling ? "is-rolling" : ""} ${dragging ? "is-dragging" : ""} ${open ? "is-open" : ""} ${sleeping ? "is-sleeping" : ""} ${mood !== "idle" ? "is-talking" : ""}`}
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
        <span className="pocky-body">
          {POSES.map((p) => (
            // eslint-disable-next-line @next/next/no-img-element -- every pose stays loaded so switching never flickers
            <img key={p} src={`${dir}${p}.webp`} alt="" draggable={false} className={p === pose ? "on" : ""} />
          ))}
        </span>
      </button>
    </div>
  );
}
