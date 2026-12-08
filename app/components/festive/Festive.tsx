"use client";

import { useSyncExternalStore } from 'react';
import './festive.css';

/*
 * Christmas decorations, shared with the app (pj3 src/components/festive/Festive.tsx, same
 * file: keep them in step). Everything here is decoration only: absolutely positioned, ignores
 * taps (pointer-events: none), hidden from screen readers, and still when the phone asks for less
 * motion. Nothing here takes up space, so no layout, text or button moves.
 *
 * The season switches itself on and off: 1 December to 6 January.
 */

export function isFestive(d = new Date()): boolean {
  const m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6);
}

const never = () => () => {};
/** Off on the server, the real date in the browser, so a page built ahead of time never shows the wrong season. */
export function useFestive(): boolean {
  return useSyncExternalStore(never, () => isFestive(), () => false);
}

const BULBS = ['#ff3b4e', '#ffc83d', '#2fd47a', '#fff1c9'];

/** One swag of the garland: gold tinsel with three lights hanging from it. 96 x 30. */
function Swag({ i }: { i: number }) {
  const at = [
    [19, 9.6],
    [48, 13],
    [77, 9.6],
  ];
  return (
    <svg className="pjx-swag" viewBox="0 0 96 30" width="96" height="30" aria-hidden="true">
      <path d="M0 4 Q48 22 96 4" className="pjx-wire" />
      <path d="M0 4 Q48 22 96 4" className="pjx-tinsel" />
      <path d="M0 4 Q48 22 96 4" className="pjx-tinsel pjx-tinsel-2" />
      {at.map(([x, y], k) => {
        const c = BULBS[(i * 3 + k) % BULBS.length];
        return (
          <g key={k} className="pjx-bulb" style={{ ['--d' as string]: `${((i * 3 + k) * 0.37) % 2.6}s` }}>
            <circle cx={x} cy={y + 7} r="6.5" fill={c} className="pjx-glow" />
            <rect x={x - 1.6} y={y - 0.5} width="3.2" height="3" rx="0.8" fill="#1f3b2d" />
            <ellipse cx={x} cy={y + 6.4} rx="2.6" ry="3.8" fill={c} />
            <ellipse cx={x - 0.8} cy={y + 5.2} rx="0.8" ry="1.4" fill="#fff" opacity=".75" />
          </g>
        );
      })}
    </svg>
  );
}

/** Tinsel garland with lights, draped along the bottom edge of a header. */
export function Garland({ swags = 10 }: { swags?: number }) {
  return (
    <div className="pjx-garland" aria-hidden="true">
      {Array.from({ length: swags }, (_, i) => (
        <Swag key={i} i={i} />
      ))}
    </div>
  );
}

const HOLLY_LEAF =
  'M0 0 C6 -6 10 -3 13 -8 C15 -3 20 -5 24 -10 C25 -4 30 -5 34 -9 C34 -3 38 -2 42 0 C38 2 34 3 34 9 C30 5 25 4 24 10 C20 5 15 3 13 8 C10 3 6 6 0 0 Z';

/** Holly sprig with two small gold bells and a red bow. 74 x 54. */
export function HollyBells({ className = '' }: { className?: string }) {
  return (
    <svg className={`pjx-holly ${className}`} viewBox="0 0 74 54" width="74" height="54" aria-hidden="true">
      <defs>
        <linearGradient id="pjx-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3fa86a" />
          <stop offset="1" stopColor="#17583a" />
        </linearGradient>
        <radialGradient id="pjx-gold" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fff2b8" />
          <stop offset=".45" stopColor="#f2c14b" />
          <stop offset="1" stopColor="#a87a0a" />
        </radialGradient>
        <radialGradient id="pjx-berry" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#ff6b6b" />
          <stop offset="1" stopColor="#b3101f" />
        </radialGradient>
      </defs>
      <g transform="translate(36 16) rotate(-28)">
        <path d={HOLLY_LEAF} fill="url(#pjx-leaf)" />
        <path d="M2 0 L40 0" stroke="#8fd3a8" strokeWidth=".8" opacity=".7" />
      </g>
      <g transform="translate(36 16) rotate(208)">
        <path d={HOLLY_LEAF} fill="url(#pjx-leaf)" />
        <path d="M2 0 L40 0" stroke="#8fd3a8" strokeWidth=".8" opacity=".7" />
      </g>
      {/* bells, hanging under the leaves */}
      <g className="pjx-bell" style={{ transformOrigin: '28px 22px' }}>
        <path d="M28 22 L28 25" stroke="#7a5a08" strokeWidth="1" />
        <path d="M19 41 C19 31 22 25 28 25 C34 25 37 31 37 41 L39 44 L17 44 Z" fill="url(#pjx-gold)" />
        <circle cx="28" cy="46" r="2.4" fill="#a87a0a" />
      </g>
      <g className="pjx-bell pjx-bell-2" style={{ transformOrigin: '46px 22px' }}>
        <path d="M46 22 L46 26" stroke="#7a5a08" strokeWidth="1" />
        <path d="M38 42 C38 33 41 26 46 26 C51 26 54 33 54 42 L56 45 L36 45 Z" fill="url(#pjx-gold)" />
        <circle cx="46" cy="47" r="2.3" fill="#a87a0a" />
      </g>
      {/* bow and berries where it all meets */}
      <path d="M37 19 C31 13 27 17 30 21 C32 23 35 21 37 19 C39 21 42 23 44 21 C47 17 43 13 37 19 Z" fill="#d81c2b" />
      <circle cx="33" cy="15" r="3.4" fill="url(#pjx-berry)" />
      <circle cx="39" cy="12.5" r="3.4" fill="url(#pjx-berry)" />
      <circle cx="41" cy="18" r="3.2" fill="url(#pjx-berry)" />
      <circle cx="38" cy="11.5" r="1" fill="#fff" opacity=".7" />
    </svg>
  );
}

/** A small candy cane, hook at the top (hangs from the garland). 22 x 44. */
export function CandyCane({ className = '' }: { className?: string }) {
  const d = 'M7 42 L7 12 A7 7 0 0 1 21 12 L21 15';
  return (
    <svg className={`pjx-cane ${className}`} viewBox="0 0 28 46" width="22" height="36" aria-hidden="true">
      <path d={d} stroke="#c9d2dd" strokeWidth="6.6" fill="none" strokeLinecap="round" transform="translate(.6 .8)" opacity=".5" />
      <path d={d} stroke="#ffffff" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d={d} stroke="#e0202f" strokeWidth="6" fill="none" strokeDasharray="3.2 3.6" />
      <path d="M5.4 40 L5.4 12" stroke="#fff" strokeWidth="1.2" opacity=".6" strokeLinecap="round" />
    </svg>
  );
}

/** Mistletoe hanging on a red ribbon from the top edge. 46 x 70. */
export function Mistletoe({ className = '' }: { className?: string }) {
  return (
    <svg className={`pjx-mistletoe ${className}`} viewBox="0 0 46 70" width="46" height="70" aria-hidden="true">
      <defs>
        <linearGradient id="pjx-mleaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a9cf7f" />
          <stop offset="1" stopColor="#4f8a3a" />
        </linearGradient>
      </defs>
      <path d="M23 0 L23 36" stroke="#d81c2b" strokeWidth="2" />
      <g className="pjx-sway" style={{ transformOrigin: '23px 0px' }}>
        <ellipse cx="13" cy="48" rx="11" ry="5" transform="rotate(-35 13 48)" fill="url(#pjx-mleaf)" />
        <ellipse cx="33" cy="48" rx="11" ry="5" transform="rotate(35 33 48)" fill="url(#pjx-mleaf)" />
        <ellipse cx="16" cy="58" rx="9" ry="4.2" transform="rotate(-70 16 58)" fill="url(#pjx-mleaf)" />
        <ellipse cx="30" cy="58" rx="9" ry="4.2" transform="rotate(70 30 58)" fill="url(#pjx-mleaf)" />
        <path d="M23 36 C17 30 13 34 17 38 C19 40 21 38 23 36 C25 38 27 40 29 38 C33 34 29 30 23 36 Z" fill="#d81c2b" />
        <circle cx="21" cy="44" r="2.6" fill="#f7f4e6" stroke="#d6d0b8" strokeWidth=".6" />
        <circle cx="25.5" cy="45" r="2.6" fill="#f7f4e6" stroke="#d6d0b8" strokeWidth=".6" />
        <circle cx="23" cy="48.5" r="2.6" fill="#f7f4e6" stroke="#d6d0b8" strokeWidth=".6" />
      </g>
    </svg>
  );
}

function Flake({ size }: { size: number }) {
  return (
    <svg viewBox="-10 -10 20 20" width={size} height={size} aria-hidden="true">
      <g stroke="#fff" strokeWidth="1.3" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d="M0 -9 L0 9 M0 -5.5 L-2.6 -8 M0 -5.5 L2.6 -8 M0 5.5 L-2.6 8 M0 5.5 L2.6 8" />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** A handful of delicate snowflakes drifting down inside the parent (which needs overflow: hidden or the layer's clip). */
export function Snow({ flakes = 6 }: { flakes?: number }) {
  const spots = [8, 27, 46, 63, 79, 92, 36, 70];
  return (
    <div className="pjx-snow" aria-hidden="true">
      {Array.from({ length: flakes }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${spots[i % spots.length]}%`,
            ['--d' as string]: `${-i * 3.1}s`,
            ['--t' as string]: `${15 + (i % 3) * 4}s`,
            ['--o' as string]: String(0.45 + (i % 3) * 0.15),
          }}
        >
          <Flake size={7 + (i % 3) * 2} />
        </span>
      ))}
    </div>
  );
}

/** Snow drifting inside a header or band (the parent needs the pjx-host class). */
export function FestiveSnow({ flakes = 6 }: { flakes?: number }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className="pjx-clip" aria-hidden="true">
      <Snow flakes={flakes} />
    </div>
  );
}

/**
 * Tinsel garland with lights along the bottom edge (or along the top edge with `top`), a candy cane
 * at one end and holly with bells at the other.
 */
export function FestiveHem({ swags = 10, top = false }: { swags?: number; top?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className={`pjx-hem ${top ? "pjx-hem-top" : ""}`} aria-hidden="true">
      <Garland swags={swags} />
      <CandyCane className="pjx-hem-cane" />
      <HollyBells className="pjx-hem-holly" />
    </div>
  );
}

/** Everything a header wears: snow inside, the garland along its bottom edge. */
export function FestiveHeader({ swags = 10 }: { swags?: number }) {
  return (
    <>
      <FestiveSnow />
      <FestiveHem swags={swags} />
    </>
  );
}

/** Mistletoe in an empty top corner, with a little snow. For bands like the sign-in header. */
export function FestiveCorner({ side = 'right', snow = true }: { side?: 'left' | 'right'; snow?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <>
      {snow && (
        <div className="pjx-clip" aria-hidden="true">
          <Snow flakes={5} />
        </div>
      )}
      <span className={`pjx-ribbon pjx-corner-${side}`} aria-hidden="true" />
      <Mistletoe className={`pjx-corner pjx-corner-${side}`} />
    </>
  );
}
