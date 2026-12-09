"use client";

import { useSyncExternalStore } from 'react';
import './festive.css';

/*
 * Christmas decorations, shared with the app (pj3 src/components/festive/Festive.tsx, same
 * file: keep them in step). Real photographed decorations (public/festive, cut from Pixabay
 * photos: designs/xmas-photos/SOURCES.md). Everything here is decoration only: absolutely
 * positioned, ignores taps (pointer-events: none), hidden from screen readers, and still when the
 * phone asks for less motion. Nothing here takes up space, so no layout, text or button moves.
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

function Photo({ name, w, h, className, style }: { name: string; w: number; h: number; className: string; style?: React.CSSProperties }) {
  return (
    <img
      src={`/festive/${name}.webp`}
      width={w}
      height={h}
      alt=""
      aria-hidden="true"
      decoding="async"
      draggable={false}
      className={className}
      style={style}
    />
  );
}

/* ---- From the first Christmas version: gold tinsel with twinkling lights, holly with bells ---- */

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

/** A six-armed snow crystal, for the sharp flakes among the soft ones. */
const CRYSTAL = (
  <svg viewBox="-12 -12 24 24" aria-hidden="true">
    {[0, 60, 120].map((r) => (
      <g key={r} transform={`rotate(${r})`}>
        <path d="M0 -11 V11 M-3.2 -8 L0 -5.4 L3.2 -8 M-3.2 8 L0 5.4 L3.2 8" />
      </g>
    ))}
  </svg>
);

/**
 * Soft, out-of-focus snow drifting down inside the parent, with `crystals` every third flake a
 * bigger, sharp snow crystal. Positions are fixed per flake (no randomness), spread evenly.
 */
export function Snow({ flakes = 10, crystals = false }: { flakes?: number; crystals?: boolean }) {
  return (
    <div className="pjx-snow" aria-hidden="true">
      {Array.from({ length: flakes }, (_, i) => {
        const crystal = crystals && i % 3 === 1;
        const size = crystal ? 11 + ((i * 5) % 8) : 3 + ((i * 7) % 5);
        return (
          <span
            key={i}
            className={crystal ? 'crystal' : undefined}
            style={{
              left: `${(i * 61.8 + 4) % 100}%`,
              width: `${size}px`,
              height: `${size}px`,
              ['--d' as string]: `${-((i * 2.9) % 24)}s`,
              ['--t' as string]: `${13 + ((i * 5) % 11)}s`,
              ['--o' as string]: String(0.55 + ((i * 3) % 4) * 0.12),
            }}
          >
            {crystal && CRYSTAL}
          </span>
        );
      })}
    </div>
  );
}

/**
 * Snow falling over the whole app, every screen. Never takes a tap; hidden when the phone asks for
 * less motion. `big` makes the flakes about twice the size (the phone app).
 */
export function FestiveScreen({ flakes = 26, big = false }: { flakes?: number; big?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className={`pjx-screen${big ? " pjx-screen-big" : ""}`} aria-hidden="true">
      <Snow flakes={flakes} />
    </div>
  );
}


/** Snow drifting inside a header or band (the parent needs the pjx-host class). */
export function FestiveSnow({ flakes = 15 }: { flakes?: number }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className="pjx-clip" aria-hidden="true">
      <Snow flakes={flakes} crystals />
    </div>
  );
}

/** Where the small candy canes hang along a garland (percent of its width). */
const CANES = [14, 32, 50, 68, 86];

/**
 * Along the bottom edge (or the top edge with `top`): real holly, the gold tinsel with twinkling
 * lights draped just under it, small candy canes hanging from the tinsel, a big candy cane at the
 * left end and holly with gold bells at the right.
 */
export function FestiveHem({ top = false }: { top?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className={`pjx-hem ${top ? 'pjx-hem-top' : ''}`} aria-hidden="true">
      <span className="pjx-tinsel-run">
        <Garland swags={16} />
      </span>
      <span className="pjx-holly" />
      {CANES.map((x, i) => (
        <Photo key={x} name="candy-cane" w={10} h={19} className={`pjx-cane-hang ${i % 2 ? 'flip' : ''}`} style={{ left: `${x}%` }} />
      ))}
      <Photo name="candy-cane" w={20} h={38} className="pjx-hem-cane" />
      <HollyBells className="pjx-hem-holly" />
    </div>
  );
}

/**
 * Along the very top of a header: a fir garland hung with red and gold baubles and twinkling
 * lights, fir boughs with baubles down both top corners and, with `bow`, a big red bow in the
 * middle (real photos). Drawn behind the header's own buttons and text, so it never covers
 * anything. The parent needs the pjx-host class.
 */
export function FestiveRibbons({ bow = false }: { bow?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className="pjx-ribbons" aria-hidden="true">
      <span className="pjx-ribbons-lights">
        <Garland swags={12} />
      </span>
      <Photo name="fir-corner" w={66} h={82} className="pjx-fir-corner" />
      <Photo name="fir-corner" w={66} h={82} className="pjx-fir-corner right" />
      {bow && <Photo name="bow-red" w={70} h={40} className="pjx-bow" />}
    </div>
  );
}

/**
 * Everything a header wears: the fir garland along the top (with a red bow in the middle when
 * `bow`: headers whose top centre is empty), snow inside, the holly along its bottom edge.
 */
export function FestiveHeader({ bow = false }: { bow?: boolean }) {
  return (
    <>
      <FestiveRibbons bow={bow} />
      <FestiveSnow />
      <FestiveHem />
    </>
  );
}

/** Baubles hanging into an empty top corner, with a little snow. For bands like the sign-in header. */
export function FestiveCorner({ side = 'right', snow = true }: { side?: 'left' | 'right'; snow?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <>
      {snow && (
        <div className="pjx-clip" aria-hidden="true">
          <Snow flakes={10} />
        </div>
      )}
      <Photo name="baubles" w={78} h={100} className={`pjx-corner pjx-corner-${side}`} />
      <Photo name="candy-cane" w={22} h={42} className={`pjx-corner-cane pjx-corner-cane-${side}`} />
      <Photo name="candy-cane" w={16} h={30} className={`pjx-corner-cane pjx-corner-cane-${side} two`} />
    </>
  );
}

/**
 * Under a sticky top bar (the parent must be positioned): the tinsel with lights across the full
 * width, and on wide screens baubles and candy canes hanging into the empty margins either side.
 */
export function FestiveRibbon() {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className="pjx-ribbon" aria-hidden="true">
      <span className="pjx-ribbon-tinsel">
        <Garland swags={30} />
      </span>
      {(['left', 'right'] as const).map((side) => (
        <span key={side} className={`pjx-ribbon-side pjx-ribbon-side-${side}`}>
          <Photo name="baubles" w={78} h={100} className={`pjx-corner pjx-corner-${side}`} />
          <Photo name="candy-cane" w={22} h={42} className={`pjx-corner-cane pjx-corner-cane-${side}`} />
          <Photo name="candy-cane" w={16} h={30} className={`pjx-corner-cane pjx-corner-cane-${side} two`} />
        </span>
      ))}
    </div>
  );
}

/** A small holly sprig with bells on the corner of a round badge, such as the logo (the badge must be positioned). */
export function FestiveBadge() {
  const on = useFestive();
  if (!on) return null;
  return <HollyBells className="pjx-badge-holly" />;
}

/**
 * Just after a page title's text: holly with gold bells and a candy cane. Put it inside a
 * positioned inline wrapper round the title text; it takes no space.
 */
export function FestiveTitle() {
  const on = useFestive();
  if (!on) return null;
  return (
    <span className="pjx-title" aria-hidden="true">
      <HollyBells className="pjx-title-holly" />
      <Photo name="candy-cane" w={14} h={27} className="pjx-title-cane" />
    </span>
  );
}

/** A pine bough with a bauble, wrapped round the top-left corner of a card. */
export function FestivePine() {
  const on = useFestive();
  if (!on) return null;
  return <Photo name="pine-corner" w={118} h={120} className="pjx-pine" />;
}
