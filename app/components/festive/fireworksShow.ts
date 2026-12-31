/*
 * The fireworks themselves: about 4 seconds on one canvas, no sound. Shared with the app (keep
 * in step with pj3 src/components/festive/fireworksShow.ts).
 *
 * Every spark's place is worked out from the time alone (nothing accumulates), so a slow phone
 * just draws fewer frames and the show still ends on time. Sparks of one shell and colour are drawn
 * as a single path, which is what keeps it cheap.
 */
export const SHOW_MS = 4200;
const FADE_MS = 550;

type Kind = 'peony' | 'ring' | 'willow';
type Shell = { at: number; x: number; y: number; r: number; kind: Kind; colors: string[] };

const BLUE = '#1a7ff5';
const SKY = '#38bdf8';
const DEEP_BLUE = '#0f56c9';
const DEEP_SKY = '#0a93dc';
const GOLD = '#ffb81c';
const WHITE = '#ffffff';
const RISE = 0.6; // seconds from launch to burst

/** `at` is when it bursts (seconds); x, y are parts of the screen; r is part of its width. */
export function showPlan(dark: boolean): Shell[] {
  // On a light screen the blues are deeper, and white is kept to the blue headers at the top.
  const blue = dark ? BLUE : DEEP_BLUE;
  const sky = dark ? SKY : DEEP_SKY;
  const low = dark ? WHITE : sky;
  return [
    { at: 0.5, x: 0.5, y: 0.27, r: 0.5, kind: 'peony', colors: [GOLD, WHITE] },
    { at: 0.95, x: 0.2, y: 0.5, r: 0.36, kind: 'ring', colors: [blue, low] },
    { at: 1.15, x: 0.8, y: 0.2, r: 0.38, kind: 'peony', colors: [sky, WHITE] },
    { at: 1.5, x: 0.7, y: 0.64, r: 0.42, kind: 'peony', colors: [GOLD, blue] },
    { at: 1.8, x: 0.24, y: 0.16, r: 0.34, kind: 'ring', colors: [WHITE, GOLD] },
    { at: 2.15, x: 0.26, y: 0.7, r: 0.38, kind: 'peony', colors: [blue, sky] },
    { at: 2.35, x: 0.8, y: 0.42, r: 0.4, kind: 'peony', colors: [sky, low] },
    { at: 2.55, x: 0.48, y: 0.3, r: 0.68, kind: 'willow', colors: [GOLD, dark ? WHITE : GOLD] },
  ];
}

const TAU = Math.PI * 2;
/** Repeatable "random" number from 0 to 1. */
const rand = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

export function playFireworks(canvas: HTMLCanvasElement, opts: { dark: boolean; onDone: () => void }): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    opts.onDone();
    return () => {};
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const modest = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3;
  const plan = showPlan(opts.dark);
  let W = 0;
  let H = 0;
  const resize = () => {
    const scale = Math.min(window.devicePixelRatio || 1, modest ? 1 : 1.75);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineCap = 'round';
  };
  resize();

  let stars = modest ? 48 : 96;
  let raf = 0;
  let last = 0;
  let played = 0;
  let slow = 0;
  let over = false;

  /** A spark's distance from the burst after t seconds, with air drag. */
  const spread = (t: number) => 1 - Math.exp(-3.1 * t);

  const drawShell = (s: Shell, index: number, time: number) => {
    const cx = s.x * W;
    const cy = s.y * H;
    const t = time - s.at;
    if (t < 0) {
      // Rising: a short gold streak that slows as it climbs.
      const p = 1 + t / RISE;
      if (p <= 0) return;
      const yAt = (q: number) => H * 1.02 + (cy - H * 1.02) * (1 - (1 - q) * (1 - q));
      ctx.globalAlpha = 0.85 * (1 - p * 0.5);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx, yAt(p));
      ctx.lineTo(cx, yAt(Math.max(0, p - 0.09)));
      ctx.stroke();
      return;
    }
    const life = s.kind === 'willow' ? 1.75 : 1.3;
    const p = t / life;
    if (p >= 1) return;
    const R = Math.min(s.r * W, 260);

    if (t < 0.16) {
      // The flash at the moment it opens.
      const f = 1 - t / 0.16;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.45);
      g.addColorStop(0, 'rgba(255,255,255,.95)');
      g.addColorStop(0.35, `${s.colors[0]}88`);
      g.addColorStop(1, `${s.colors[0]}00`);
      ctx.globalAlpha = f;
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }

    const tail = s.kind === 'willow' ? 0.2 : 0.095;
    const fall = s.kind === 'willow' ? 95 : 46;
    const fade = p < 0.5 ? 1 : 1 - (p - 0.5) / 0.5;
    const width = (s.kind === 'willow' ? 2.2 : 3) * (1 - p * 0.45);
    // Groups: two colours, each split in two so half can twinkle while the other half glows.
    for (let g = 0; g < 4; g++) {
      const twinkle = p > 0.55 && Math.floor(time * 16 + index) % 2 === g % 2 ? 0.35 : 1;
      ctx.beginPath();
      for (let i = g; i < stars; i += 4) {
        const a = (i / stars) * TAU + index;
        const speed = s.kind === 'ring' ? 0.94 + rand(i + index) * 0.08 : Math.sqrt(0.08 + 0.92 * rand(i * 3 + index * 17));
        const at = (u: number) => R * speed * spread(u);
        const back = Math.max(0, t - tail);
        const [d, d0] = [at(t), at(back)];
        const [cos, sin] = [Math.cos(a), Math.sin(a) * (s.kind === 'ring' ? 0.8 : 1)];
        ctx.moveTo(cx + cos * d0, cy + sin * d0 + fall * back * back);
        ctx.lineTo(cx + cos * d, cy + sin * d + fall * t * t);
      }
      // Dark screen: a soft glow. Light screen: a white edge, so blue sparks show on a blue header.
      ctx.strokeStyle = opts.dark ? s.colors[g >> 1] : WHITE;
      ctx.globalAlpha = fade * twinkle * (opts.dark ? 0.28 : 0.7);
      ctx.lineWidth = width * (opts.dark ? 2.9 : 2);
      ctx.stroke();
      ctx.strokeStyle = s.colors[g >> 1];
      ctx.globalAlpha = fade * twinkle;
      ctx.lineWidth = width;
      ctx.stroke();
      if (p < 0.45) {
        ctx.strokeStyle = WHITE; // white-hot while new
        ctx.globalAlpha = (0.45 - p) * 1.7;
        ctx.lineWidth = width * 0.4;
        ctx.stroke();
      }
    }
  };

  const finish = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', resize);
  };

  const frame = (now: number) => {
    const dt = last ? now - last : 16;
    last = now;
    played += Math.min(dt, 100);
    if (dt > 30) slow++;
    if (slow > 8 && stars > 28) {
      stars = Math.round(stars * 0.6); // this phone is struggling: fewer sparks
      slow = 0;
    }
    if (played >= SHOW_MS) {
      ctx.clearRect(0, 0, W, H);
      finish();
      opts.onDone();
      return;
    }
    ctx.clearRect(0, 0, W, H);
    canvas.style.opacity = String(Math.min(1, (SHOW_MS - played) / FADE_MS));
    plan.forEach((s, i) => drawShell(s, i, played / 1000));
    raf = requestAnimationFrame(frame);
  };

  // In the background: stop drawing, and carry on from the same moment afterwards.
  const onVisibility = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (document.visibilityState === 'visible' && !over) raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', resize);
  onVisibility();
  return finish;
}
