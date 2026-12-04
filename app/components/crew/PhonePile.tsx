"use client";

import { useEffect, useRef, useState } from "react";
import type MatterNS from "matter-js";
import { SPR, crewBus, prefersReducedMotion, type SpriteKey } from "./sprites";
import "./crew.css";

type Tool = MatterNS.Body & { k: SpriteKey; dw: number; dh: number };
type Pt = { x: number; y: number };

const DROP: [SpriteKey, number][] = [
  ["crew", 140], ["saw", 150], ["mop", 150], ["hammer", 140], ["spray", 112],
  ["duo", 128], ["jug", 96], ["pliers", 120], ["brush", 74], ["driver", 128],
];

/**
 * Phone sign-in: the same tools fall from the top and pile up above the form card. Press a tool to
 * grab it and drag it around (it swings from your finger and knocks the others); let go to fling it.
 * A quick tap flicks it up. Wrong code: they frown, look down and lose their colour for a moment.
 * The physics library only loads on phones (this component is not mounted on desktop).
 */
export default function PhonePile({ className = "" }: { className?: string }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = prefersReducedMotion();
    let cancelled = false;
    let raf = 0;
    const timers: number[] = [];
    let cleanupInput = () => {};

    (async () => {
      const M = (await import("matter-js")).default;
      if (cancelled) return;

      const IMG = {} as Record<SpriteKey, HTMLImageElement>;
      (Object.keys(SPR) as SpriteKey[]).forEach((k) => {
        const i = new Image();
        i.src = SPR[k].src;
        IMG[k] = i;
      });

      let W = 0, H = 0;
      const size = () => {
        const r = cv.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        W = r.width;
        H = r.height;
        cv.width = W * dpr;
        cv.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      size();

      const eng = M.Engine.create({ gravity: { x: 0, y: 1.1, scale: 0.001 } });
      const bodies: Tool[] = [];
      let gaze: Pt | null = null;
      let sadUntil = 0;

      const wall = { isStatic: true };
      M.Composite.add(eng.world, [
        M.Bodies.rectangle(W / 2, -460, W * 2, 60, wall),
        M.Bodies.rectangle(W / 2, H + 30, W * 2, 60, wall),
        M.Bodies.rectangle(-30, H / 2 - 400, 60, H + 1000, wall),
        M.Bodies.rectangle(W + 30, H / 2 - 400, 60, H + 1000, wall),
      ]);

      const make = (k: SpriteKey, hgt: number, x: number, y: number) => {
        const s = SPR[k];
        const h = hgt * Math.min(1.2, W / 370);
        const w = (h * s.w) / s.h;
        const b = M.Bodies.rectangle(x, y, w * 0.78, h * 0.92, {
          chamfer: { radius: Math.min(w, h) * 0.3 },
          restitution: 0.3,
          friction: 0.7,
          density: 0.0015,
        }) as Tool;
        b.k = k;
        b.dw = w;
        b.dh = h;
        M.Body.setAngle(b, (Math.random() - 0.5) * 1.2);
        M.Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.1);
        return b;
      };

      DROP.forEach(([k, h], i) => {
        const drop = () => {
          const b = make(k, h, 50 + Math.random() * (W - 100), -120 - Math.random() * 60);
          bodies.push(b);
          M.Composite.add(eng.world, b);
        };
        if (reduce) drop();
        else timers.push(window.setTimeout(drop, 380 + i * 170));
      });
      if (reduce) for (let i = 0; i < 500; i++) M.Engine.update(eng, 16);
      timers.push(window.setTimeout(() => setHint(true), reduce ? 0 : 3000));

      const drawPupils = (b: Tool) => {
        const s = SPR[b.k];
        let tx = gaze ? gaze.x : W / 2;
        let ty = gaze ? gaze.y : H + 260; // default: looking down at the form
        const sad = performance.now() < sadUntil;
        if (sad) {
          tx = b.position.x;
          ty = b.position.y + 500;
        }
        const c = Math.cos(-b.angle), sn = Math.sin(-b.angle);
        const lx = (tx - b.position.x) * c - (ty - b.position.y) * sn;
        const ly = (tx - b.position.x) * sn + (ty - b.position.y) * c;
        s.eyes.forEach((e, i) => {
          const ex = (e.cx - 0.5) * b.dw, ey = (e.cy - 0.5) * b.dh, pr = e.pr * b.dw;
          const maxX = Math.max(0, e.rx * b.dw - pr) * 0.85, maxY = Math.max(0, e.ry * b.dh - pr) * 0.85;
          const dx = lx - ex, dy = ly - ey, d = Math.hypot(dx, dy) || 1;
          const px = ex + (dx / d) * maxX, py = ey + (dy / d) * maxY;
          if (e.draw) {
            ctx.fillStyle = "#fff";
            ctx.strokeStyle = "#111827";
            ctx.lineWidth = Math.max(1.4, e.rx * b.dw * 0.14);
            ctx.beginPath();
            ctx.ellipse(ex, ey, e.rx * b.dw, e.ry * b.dh, 0, 0, 7);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = "#111827";
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, 7);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(px - pr * 0.3, py - pr * 0.35, pr * 0.32, 0, 7);
          ctx.fill();
          if (sad) {
            // worried brow, inner end raised
            const mate = s.eyes[i % 2 ? i - 1 : i + 1];
            const left = mate ? e.cx < mate.cx : true;
            const bw = e.rx * b.dw * 0.85, by = ey - e.ry * b.dh * 1.6;
            ctx.save();
            ctx.translate(ex, by);
            ctx.rotate(left ? -0.38 : 0.38);
            ctx.strokeStyle = "#111827";
            ctx.lineWidth = Math.max(2, pr * 0.55);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(-bw, 0);
            ctx.lineTo(bw, 0);
            ctx.stroke();
            ctx.restore();
          }
        });
      };

      let last = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(32, now - last);
        last = now;
        if (!reduce) M.Engine.update(eng, dt);
        ctx.clearRect(0, 0, W, H);
        const sad = performance.now() < sadUntil;
        for (const b of bodies) {
          ctx.fillStyle = "rgba(15,23,42,.06)";
          ctx.beginPath();
          ctx.ellipse(b.position.x, H - 3, b.dw * 0.4, 4, 0, 0, 7);
          ctx.fill();
          const img = IMG[b.k];
          if (!img.complete) continue;
          ctx.save();
          ctx.translate(b.position.x, b.position.y);
          ctx.rotate(b.angle);
          if (sad) ctx.filter = "saturate(.3) brightness(.9)"; // the colour drains out of them
          ctx.drawImage(img, -b.dw / 2, -b.dh / 2, b.dw, b.dh);
          ctx.filter = "none";
          drawPupils(b);
          ctx.restore();
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      /* touch: grab + drag + fling, or tap to flick */
      let grab: { pt: Pt; t: number; moved: number; body: Tool | null; c: MatterNS.Constraint | null } | null = null;
      const ptOf = (e: PointerEvent): Pt => {
        const r = cv.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      };
      const down = (e: PointerEvent) => {
        const pt = ptOf(e);
        gaze = pt;
        const hit = (M.Query.point(bodies, pt)[0] as Tool | undefined) ?? null;
        grab = { pt, t: performance.now(), moved: 0, body: hit, c: null };
        if (hit) {
          // pin the tool to the finger at the exact spot that was touched (in the tool's own frame)
          const dx = pt.x - hit.position.x, dy = pt.y - hit.position.y;
          const c = Math.cos(-hit.angle), s = Math.sin(-hit.angle);
          grab.c = M.Constraint.create({ pointA: { ...pt }, bodyB: hit, pointB: { x: dx * c - dy * s, y: dx * s + dy * c }, stiffness: 0.18, damping: 0.08, length: 0 });
          M.Composite.add(eng.world, grab.c);
          cv.classList.add("pjc-grabbing");
        }
        try {
          cv.setPointerCapture(e.pointerId);
        } catch {}
      };
      const move = (e: PointerEvent) => {
        if (!grab) return;
        const pt = ptOf(e);
        grab.moved += Math.hypot(pt.x - grab.pt.x, pt.y - grab.pt.y);
        grab.pt = pt;
        gaze = pt;
        if (grab.c) {
          grab.c.pointA.x = pt.x;
          grab.c.pointA.y = pt.y;
        }
      };
      const release = () => {
        if (!grab) return;
        const g = grab;
        grab = null;
        cv.classList.remove("pjc-grabbing");
        if (g.c) M.Composite.remove(eng.world, g.c);
        if (g.moved < 8 && performance.now() - g.t < 300) {
          const list = g.body ? [g.body] : bodies.filter((b) => Math.hypot(b.position.x - g.pt.x, b.position.y - g.pt.y) < 90);
          list.forEach((b) => {
            M.Body.setVelocity(b, { x: (b.position.x - g.pt.x) * 0.08 + (Math.random() - 0.5) * 4, y: -11 - Math.random() * 4 });
            M.Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.45);
          });
        }
        const lastPt = g.pt;
        timers.push(window.setTimeout(() => { if (gaze === lastPt) gaze = null; }, 2000));
      };
      cv.addEventListener("pointerdown", down);
      cv.addEventListener("pointermove", move);
      cv.addEventListener("pointerup", release);
      cv.addEventListener("pointercancel", release);

      const off = crewBus.on((ev) => {
        if (ev.type === "oops") sadUntil = performance.now() + 2200;
        if (ev.type === "win") {
          gaze = { x: W / 2, y: -200 };
          bodies.forEach((b) => {
            M.Body.setVelocity(b, { x: (Math.random() - 0.5) * 6, y: -12 - Math.random() * 5 });
            M.Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.4);
          });
        }
        if (ev.type === "reset") {
          sadUntil = 0;
          gaze = null;
        }
      });

      cleanupInput = () => {
        cv.removeEventListener("pointerdown", down);
        cv.removeEventListener("pointermove", move);
        cv.removeEventListener("pointerup", release);
        cv.removeEventListener("pointercancel", release);
        off();
        M.Engine.clear(eng);
      };
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      cleanupInput();
    };
  }, []);

  return (
    <div className={className || "relative"}>
      <canvas ref={cvRef} className="pjc-pile" aria-label="Cartoon tools and cleaning things falling and piling up. Tap one to knock it." />
      <div className={`pjc-hint ${hint ? "pjc-on" : ""}`}>Tap a tool</div>
    </div>
  );
}
