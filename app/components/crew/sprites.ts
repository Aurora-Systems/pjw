/**
 * The cartoon tool crew used on the sign-in page (and the home hero).
 *
 * Sprites are cut from the supplied artwork. Characters with printed pupils use a copy with the
 * pupils painted out, and live pupils are drawn on top. Eye positions are fractions of the sprite:
 * cx, cy = centre; rx (of width) and ry (of height) = the eye's radii; pr (of width) = pupil radius.
 * `draw` = the sprite has no eye white there, so one is drawn too.
 */
export type Eye = { cx: number; cy: number; rx: number; ry: number; pr: number; draw?: 1 };
export type Sprite = { src: string; w: number; h: number; eyes: Eye[] };
export type SpriteKey = "crew" | "duo" | "saw" | "hammer" | "pliers" | "driver" | "jug" | "brush" | "mop" | "spray";

const P = "/login-crew/";

export const SPR: Record<SpriteKey, Sprite> = {
  crew: {
    src: P + "e-a-0m.webp", w: 528, h: 526,
    eyes: [
      { cx: 0.7188, cy: 0.2861, rx: 0.0401, ry: 0.0402, pr: 0.0223 }, { cx: 0.9025, cy: 0.2937, rx: 0.0401, ry: 0.0402, pr: 0.0222 },
      { cx: 0.6922, cy: 0.6245, rx: 0.0472, ry: 0.0474, pr: 0.0293 }, { cx: 0.9195, cy: 0.6293, rx: 0.0472, ry: 0.0447, pr: 0.0276 },
      // hard hat
      { cx: 0.214, cy: 0.4601, rx: 0.042, ry: 0.0422, pr: 0.0182, draw: 1 }, { cx: 0.3674, cy: 0.4639, rx: 0.0455, ry: 0.0457, pr: 0.0197, draw: 1 },
      // crimper
      { cx: 0.3911, cy: 0.6996, rx: 0.0385, ry: 0.0387, pr: 0.0167, draw: 1 }, { cx: 0.2225, cy: 0.7034, rx: 0.0385, ry: 0.0387, pr: 0.0167, draw: 1 },
    ],
  },
  duo: { src: P + "e-a-1.webp", w: 289, h: 514, eyes: [{ cx: 0.083, cy: 0.6761, rx: 0.0423, ry: 0.0247, pr: 0.0262 }, { cx: 0.2734, cy: 0.68, rx: 0.0423, ry: 0.0247, pr: 0.0262 }] },
  saw: { src: P + "e-b-0.webp", w: 164, h: 560, eyes: [{ cx: 0.7374, cy: 0.3375, rx: 0.1234, ry: 0.0465, pr: 0.0552 }, { cx: 0.4773, cy: 0.3708, rx: 0.1163, ry: 0.0458, pr: 0.0541 }] },
  hammer: { src: P + "e-b-1.webp", w: 213, h: 560, eyes: [{ cx: 0.6116, cy: 0.1279, rx: 0.1109, ry: 0.0436, pr: 0.0498 }, { cx: 0.3541, cy: 0.1295, rx: 0.1109, ry: 0.0436, pr: 0.0497 }] },
  pliers: { src: P + "e-b-2.webp", w: 132, h: 472, eyes: [{ cx: 0.6742, cy: 0.3549, rx: 0.1638, ry: 0.0468, pr: 0.0705 }, { cx: 0.3182, cy: 0.3581, rx: 0.1495, ry: 0.0458, pr: 0.0602 }] },
  driver: { src: P + "e-b-3.webp", w: 105, h: 497, eyes: [{ cx: 0.7286, cy: 0.2002, rx: 0.2193, ry: 0.0596, pr: 0.136 }, { cx: 0.219, cy: 0.1932, rx: 0.1701, ry: 0.0473, pr: 0.1055 }] },
  jug: { src: P + "c-0.webp", w: 332, h: 487, eyes: [{ cx: 0.631, cy: 0.6376, rx: 0.1087, ry: 0.0741, pr: 0.047, draw: 1 }, { cx: 0.2681, cy: 0.6386, rx: 0.1059, ry: 0.0722, pr: 0.0458, draw: 1 }] },
  brush: { src: P + "c-1.webp", w: 447, h: 332, eyes: [{ cx: 0.7405, cy: 0.7123, rx: 0.0848, ry: 0.1142, pr: 0.0367, draw: 1 }, { cx: 0.4306, cy: 0.7214, rx: 0.0848, ry: 0.1142, pr: 0.0367, draw: 1 }] },
  mop: { src: P + "c-2.webp", w: 299, h: 560, eyes: [{ cx: 0.3742, cy: 0.7707, rx: 0.0776, ry: 0.0415, pr: 0.0335, draw: 1 }, { cx: 0.6258, cy: 0.8063, rx: 0.0776, ry: 0.0415, pr: 0.0335, draw: 1 }] },
  spray: { src: P + "c-3.webp", w: 271, h: 534, eyes: [{ cx: 0.6919, cy: 0.6966, rx: 0.1297, ry: 0.0658, pr: 0.0561, draw: 1 }, { cx: 0.2546, cy: 0.6994, rx: 0.1331, ry: 0.0676, pr: 0.0576, draw: 1 }] },
};

/* ---- tiny event bus: the sign-in form tells the crew what is happening ---- */
export type CrewKind = "email" | "code";
export type CrewEvent =
  | { type: "focus"; kind: CrewKind; el: HTMLInputElement }
  | { type: "blur"; kind: CrewKind }
  | { type: "input"; kind: CrewKind; el: HTMLInputElement }
  | { type: "oops" }
  | { type: "win" }
  | { type: "reset" };

const subs = new Set<(e: CrewEvent) => void>();
export const crewBus = {
  emit(e: CrewEvent) {
    subs.forEach((f) => f(e));
  },
  on(f: (e: CrewEvent) => void) {
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  },
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
