"use client";

import { useEffect, type RefObject } from "react";

/**
 * Writes scroll progress (0..1) to the element as the CSS variable `--p`, once per frame while
 * scrolling, without re-rendering React.
 *
 *  - "pin":     for a tall wrapper with a sticky child. 0 when the wrapper's top hits the top of the
 *               screen, 1 when its bottom reaches the bottom of the screen.
 *  - "through": 0 when the element's top enters at the bottom of the screen, 1 when its bottom
 *               leaves at the top.
 *
 * With reduced motion the variable is fixed at `still` and nothing listens to scroll.
 * `onFrame` gets the same value for effects that need per-item maths.
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  mode: "pin" | "through",
  { still = 1, onFrame }: { still?: number; onFrame?: (p: number) => void } = {}
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--p", String(still));
      onFrame?.(still);
      return;
    }
    let raf = 0;
    let visible = true;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p =
        mode === "pin"
          ? -r.top / Math.max(1, r.height - vh)
          : (vh - r.top) / Math.max(1, vh + r.height);
      const c = Math.min(1, Math.max(0, p));
      el.style.setProperty("--p", c.toFixed(4));
      onFrame?.(c);
    };
    const tick = () => {
      if (visible && !raf) raf = requestAnimationFrame(measure);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) tick();
    }, { rootMargin: "200px 0px" });
    io.observe(el);
    measure();
    window.addEventListener("scroll", tick, { passive: true });
    window.addEventListener("resize", tick);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", tick);
      window.removeEventListener("resize", tick);
      if (raf) cancelAnimationFrame(raf);
    };
    // onFrame is expected to be stable (module-level or a ref-reading closure)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, mode, still]);
}
