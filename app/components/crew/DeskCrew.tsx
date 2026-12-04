"use client";

import { useEffect, useRef } from "react";
import { SPR, crewBus, prefersReducedMotion, type Eye, type SpriteKey } from "./sprites";
import "./crew.css";

/* Stage 1000 x 640 units. x = centre, b = feet (from top), h = height, r = resting tilt, z = layer. */
type Spot = { k: SpriteKey; x: number; b: number; h: number; r: number; z: number; d: number };
const CREW: Spot[] = [
  { k: "saw", x: 240, b: 596, h: 440, r: -10, z: 1, d: 0 },
  { k: "hammer", x: 760, b: 600, h: 420, r: 8, z: 1, d: 0.5 },
  { k: "mop", x: 925, b: 610, h: 430, r: 6, z: 2, d: 1.7 },
  { k: "driver", x: 345, b: 606, h: 370, r: -3, z: 2, d: 1.1 },
  { k: "pliers", x: 645, b: 610, h: 330, r: 4, z: 2, d: 1.5 },
  { k: "spray", x: 100, b: 616, h: 270, r: -6, z: 3, d: 0.8 },
  { k: "crew", x: 475, b: 620, h: 350, r: 0, z: 4, d: 0.3 },
  { k: "duo", x: 630, b: 624, h: 270, r: 3, z: 5, d: 1.2 },
  { k: "jug", x: 238, b: 628, h: 200, r: 4, z: 5, d: 0.6 },
  { k: "brush", x: 800, b: 630, h: 140, r: -3, z: 6, d: 1.4 },
];

type Actor = { el: HTMLDivElement; o: Spot; hopAt: number };
type Pupil = { el: HTMLDivElement; e: Eye };

/**
 * Desktop sign-in: the cartoon tools stand together on the ground. Their eyes follow the cursor,
 * they hop when the cursor passes under their feet, look away while the code is typed (no peeking),
 * slump and frown at a wrong code, and jump for joy on success. Driven by crewBus events.
 */
export default function DeskCrew({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const crew = ref.current;
    if (!crew) return;
    const reduce = prefersReducedMotion();
    const actors: Actor[] = [];
    const pupils: Pupil[] = [];

    const ground = document.createElement("div");
    ground.className = "pjc-ground";
    crew.appendChild(ground);

    for (const o of CREW) {
      const s = SPR[o.k];
      const w = (o.h * s.w) / s.h;
      const el = document.createElement("div");
      el.className = "pjc-t";
      el.style.cssText = `left:${(o.x - w / 2) / 10}%;top:${(o.b - o.h) / 6.4}%;width:${w / 10}%;height:${o.h / 6.4}%;z-index:${o.z}`;
      const bob = document.createElement("div");
      bob.className = "pjc-bob";
      bob.style.setProperty("--d", `${-o.d}s`);
      const img = document.createElement("img");
      img.src = s.src;
      img.alt = "";
      img.draggable = false;
      bob.appendChild(img);
      s.eyes.forEach((e, i, all) => {
        const mate = all[i % 2 ? i - 1 : i + 1];
        const left = mate ? e.cx < mate.cx : true;
        const brow = document.createElement("div");
        brow.className = "pjc-brow";
        brow.style.cssText = `left:${e.cx * 100}%;top:${(e.cy - e.ry * 1.75) * 100}%;width:${e.rx * 230}%;border-top-width:4px;--a:${left ? -22 : 22}deg`;
        bob.appendChild(brow);
        if (e.draw) {
          const wht = document.createElement("div");
          wht.className = "pjc-eyewhite";
          wht.style.cssText = `left:${e.cx * 100}%;top:${e.cy * 100}%;width:${e.rx * 200}%;height:${e.ry * 200}%`;
          bob.appendChild(wht);
        }
        const p = document.createElement("div");
        p.className = "pjc-pupil";
        p.style.cssText = `left:${e.cx * 100}%;top:${e.cy * 100}%;width:${e.pr * 200}%;height:${(e.pr * 200 * s.w) / s.h}%`;
        bob.appendChild(p);
        pupils.push({ el: p, e });
      });
      el.appendChild(bob);
      crew.appendChild(el);
      actors.push({ el, o, hopAt: 0 });
    }

    let mood: "calm" | "shy" | "sad" = "calm";
    let lean = 0;
    let locked = false; // eyes held on something other than the cursor
    let sadT = 0;

    const pose = (a: Actor, extraY = 0, extraR = 0) => {
      const o = a.o;
      let y = extraY;
      let r = o.r + lean * (o.k === "crew" ? 0.5 : 1) + extraR;
      let sy = 1;
      if (mood === "shy") r = o.r - 10;
      if (mood === "sad") {
        y += 9;
        r = o.r * 0.4 + (o.x < 500 ? -4 : 4);
        sy = 0.93;
      }
      a.el.style.transform = `translateY(${y}%) rotate(${r}deg) scaleY(${sy})`;
    };
    const poseAll = () => actors.forEach((a) => !a.el.classList.contains("pjc-hop") && pose(a));

    const look = (x: number, y: number) => {
      for (const { el, e } of pupils) {
        const host = el.parentElement!.getBoundingClientRect();
        const W = host.width, H = host.height;
        const ex = host.left + e.cx * W, ey = host.top + e.cy * H;
        const maxX = Math.max(0, e.rx * W - e.pr * W) * 0.85;
        const maxY = Math.max(0, e.ry * H - e.pr * W) * 0.85;
        const dx = x - ex, dy = y - ey;
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120);
        el.style.transform = `translate(calc(-50% + ${(dx / d) * maxX * k}px), calc(-50% + ${(dy / d) * maxY * k}px))`;
      }
    };

    const hop = (a: Actor, power = 1) => {
      if (reduce) return;
      const now = performance.now();
      if (now - a.hopAt < 650) return;
      a.hopAt = now;
      a.el.classList.add("pjc-hop");
      pose(a, -26 * power, (Math.random() - 0.5) * 12);
      setTimeout(() => {
        a.el.classList.remove("pjc-hop");
        pose(a);
      }, 230);
    };

    const onMove = (e: PointerEvent) => {
      if (crew.offsetParent === null) return; // hidden (phone layout)
      const r = crew.getBoundingClientRect();
      if (mood !== "shy") lean = Math.max(-6, Math.min(6, (e.clientX - (r.left + r.width / 2)) / 70));
      if (!locked) look(e.clientX, e.clientY);
      if (mood === "calm") {
        // pass under (or along the feet of) a tool and it jumps
        for (const a of actors) {
          const b = a.el.getBoundingClientRect();
          const inset = b.width * 0.18;
          if (e.clientX > b.left + inset && e.clientX < b.right - inset && e.clientY > b.bottom - b.height * 0.22 && e.clientY < b.bottom + 90) hop(a);
        }
        poseAll();
      }
    };
    window.addEventListener("pointermove", onMove);

    const caret = (inp: HTMLInputElement): [number, number] => {
      const r = inp.getBoundingClientRect();
      const len = Math.min((inp.value || "").length, 30);
      return [r.left + 18 + len * 8.6, r.top + r.height / 2];
    };

    const off = crewBus.on((ev) => {
      const r = crew.getBoundingClientRect();
      switch (ev.type) {
        case "focus":
          locked = true;
          if (ev.kind === "code") {
            mood = "shy";
            poseAll();
            look(r.left - 400, r.top - 400); // looking away, no peeking
          } else {
            mood = "calm";
            poseAll();
            look(...caret(ev.el));
          }
          break;
        case "input":
          if (ev.kind === "email") {
            look(...caret(ev.el));
            hop(actors[Math.floor(Math.random() * actors.length)], 0.4);
          }
          break;
        case "blur":
          locked = false;
          if (ev.kind === "code" && mood === "shy") {
            setTimeout(() => {
              if (!(document.activeElement as HTMLElement | null)?.closest("[data-otp]")) {
                mood = "calm";
                poseAll();
              }
            }, 0);
          }
          break;
        case "oops":
          // unhappy: worried brows, eyes down, slump, colour drains, a little shiver
          mood = "sad";
          locked = true;
          poseAll();
          crew.classList.add("pjc-sad");
          look(r.left + r.width / 2, r.bottom + 600);
          crew.classList.remove("pjc-shake");
          void crew.offsetWidth;
          crew.classList.add("pjc-shake");
          clearTimeout(sadT);
          sadT = window.setTimeout(() => {
            crew.classList.remove("pjc-sad");
            locked = false;
            mood = (document.activeElement as HTMLElement | null)?.closest("[data-otp]") ? "shy" : "calm";
            poseAll();
          }, 2200);
          break;
        case "win":
          mood = "calm";
          locked = true;
          poseAll();
          look(r.left + r.width / 2, r.top - 200);
          actors.forEach((a, i) =>
            setTimeout(() => {
              a.hopAt = 0;
              hop(a, 1.4);
            }, 100 + i * 110)
          );
          break;
        case "reset":
          mood = "calm";
          locked = false;
          crew.classList.remove("pjc-sad");
          poseAll();
          break;
      }
    });

    poseAll();
    return () => {
      window.removeEventListener("pointermove", onMove);
      off();
      clearTimeout(sadT);
      crew.replaceChildren();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`pjc-crew ${className}`}
      role="img"
      aria-label="Cartoon tools with faces watching you: a saw, a hammer, a mop, a hard hat, pliers, screwdrivers, a tape measure, a spray bottle, a jug and a scrubbing brush"
    />
  );
}
