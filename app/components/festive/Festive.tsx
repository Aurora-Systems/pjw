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

function Photo({ name, w, h, className }: { name: string; w: number; h: number; className: string }) {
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
    />
  );
}

/** Soft, out-of-focus snow drifting down inside the parent. Positions are fixed per flake (no randomness), spread evenly. */
export function Snow({ flakes = 10 }: { flakes?: number }) {
  return (
    <div className="pjx-snow" aria-hidden="true">
      {Array.from({ length: flakes }, (_, i) => {
        const size = 3 + ((i * 7) % 5);
        return (
          <span
            key={i}
            style={{
              left: `${(i * 61.8 + 4) % 100}%`,
              width: `${size}px`,
              height: `${size}px`,
              ['--d' as string]: `${-((i * 2.9) % 24)}s`,
              ['--t' as string]: `${13 + ((i * 5) % 11)}s`,
              ['--o' as string]: String(0.55 + ((i * 3) % 4) * 0.12),
            }}
          />
        );
      })}
    </div>
  );
}

/** Snow falling over the whole app, every screen. Never takes a tap; hidden when the phone asks for less motion. */
export function FestiveScreen({ flakes = 26 }: { flakes?: number }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className="pjx-screen" aria-hidden="true">
      <Snow flakes={flakes} />
    </div>
  );
}


/** Snow drifting inside a header or band (the parent needs the pjx-host class). */
export function FestiveSnow({ flakes = 12 }: { flakes?: number }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className="pjx-clip" aria-hidden="true">
      <Snow flakes={flakes} />
    </div>
  );
}

/** A holly garland along the bottom edge (or the top edge with `top`), tied with a gold bow at one end. */
export function FestiveHem({ top = false }: { top?: boolean }) {
  const on = useFestive();
  if (!on) return null;
  return (
    <div className={`pjx-hem ${top ? 'pjx-hem-top' : ''}`} aria-hidden="true">
      <span className="pjx-holly" />
      <Photo name="bow" w={36} h={54} className="pjx-hem-bow" />
    </div>
  );
}

/** Everything a header wears: snow inside, the holly along its bottom edge. */
export function FestiveHeader() {
  return (
    <>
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
    </>
  );
}

/** A pine bough with a bauble, wrapped round the top-left corner of a card. */
export function FestivePine() {
  const on = useFestive();
  if (!on) return null;
  return <Photo name="pine-corner" w={118} h={120} className="pjx-pine" />;
}
