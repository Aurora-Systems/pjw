/**
 * Data for the client home and the guided "post a job" flow on the web. Kept in step with the
 * phone app's src/lib/postJob.ts so both ask the same questions with the same one-tap answers.
 * The tile slugs are the stable category keys in the database.
 */

/** Heroicons (outline, 24px) path data, so tiles need no icon library. */
export const ICON = {
  sparkles:
    "M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z",
  leaf: "M12 21c-4.97 0-9-3.582-9-8 0-5 4-9 13-10 .5 6-1 11-4 13.5M7 17c2-3 5-6 9-8",
  water: "M12 3.75s-6 6.6-6 10.5a6 6 0 0 0 12 0c0-3.9-6-10.5-6-10.5Z",
  bolt: "m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z",
  cube: "m21 7.5-9-5.25L3 7.5m18 0-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
  scissors:
    "M7.848 8.25a3 3 0 1 1-5.196-3 3 3 0 0 1 5.196 3Zm0 0 13.402 7.5M7.848 15.75a3 3 0 1 0-5.196 3 3 3 0 0 0 5.196-3Zm0 0L21.25 8.25",
  wrench:
    "M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 0 0 4.486-6.336l-3.276 3.277a3.004 3.004 0 0 1-2.25-2.25l3.276-3.276a4.5 4.5 0 0 0-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085",
  truck:
    "M8.25 18.75a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 0 1-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 0 0-3.213-9.193 2.056 2.056 0 0 0-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 0 0-10.026 0 1.106 1.106 0 0 0-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12",
  squares:
    "M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z",
  megaphone:
    "M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 0 1-1.44-4.282m3.102.069a18.03 18.03 0 0 1-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 0 1 8.835 2.535M10.34 6.66a23.847 23.847 0 0 0 8.835-2.535m0 0A23.74 23.74 0 0 0 18.795 3m.38 1.125a23.91 23.91 0 0 1 1.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 0 0 1.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 0 1 0 3.46",
  check: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  arrow: "M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3",
  back: "M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18",
  briefcase:
    "M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 0 0 .75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 0 0-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0 1 12 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 0 1-.673-.38m0 0A2.18 2.18 0 0 1 3 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 0 1 3.413-.387m7.5 0V5.25A2.25 2.25 0 0 0 13.5 3h-3a2.25 2.25 0 0 0-2.25 2.25v.894m7.5 0a48.667 48.667 0 0 0-7.5 0",
  pin: "M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z",
  camera:
    "M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z",
  cash: "M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 0 0-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 0 1-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 0 0 3 15h-.75M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  shield:
    "M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z",
  star: "M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z",
  calendar: "M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25M3 18.75A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75M3 18.75v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5",
  chat: "M12 20.25c4.97 0 9-3.69 9-8.25s-4.03-8.25-9-8.25S3 7.44 3 12c0 2.1.85 4.02 2.26 5.47.43.45.65 1.08.53 1.7a4.5 4.5 0 0 1-.97 2.03 6 6 0 0 0 3.93-1.56c.5.1 1.02.16 1.55.16Z",
  users: "M15 19.13a9.38 9.38 0 0 0 2.63.37 9.34 9.34 0 0 0 4.12-.95 4.13 4.13 0 0 0-7.53-2.49M15 19.13v-.01c0-1.12-.29-2.17-.78-3.08M15 19.13v.1A12.32 12.32 0 0 1 8.62 21c-2.33 0-4.51-.64-6.37-1.76v-.11a6.38 6.38 0 0 1 11.96-3.08M12 6.38a3.38 3.38 0 1 1-6.75 0 3.38 3.38 0 0 1 6.75 0Zm8.25 2.25a2.63 2.63 0 1 1-5.25 0 2.63 2.63 0 0 1 5.25 0Z",
} as const;
export type IconName = keyof typeof ICON;

export interface QuickCategory {
  slug: string | null; // null = "Other": open the full picker
  label: string;
  icon: IconName;
}

export const QUICK_CATEGORIES: QuickCategory[] = [
  { slug: "cleaning", label: "Cleaning", icon: "sparkles" },
  { slug: "gardening", label: "Gardening", icon: "leaf" },
  { slug: "plumbing", label: "Plumbing", icon: "water" },
  { slug: "electrical", label: "Electrical", icon: "bolt" },
  { slug: "moving", label: "Moving", icon: "cube" },
  { slug: "hair-styling", label: "Barber & Beauty", icon: "scissors" },
  { slug: "handyman", label: "Handyman", icon: "wrench" },
  { slug: "driving", label: "Delivery", icon: "truck" },
  { slug: null, label: "Other", icon: "squares" },
];

export const TITLE_TEMPLATES: Record<string, string[]> = {
  cleaning: ["Clean my house", "Deep clean a 3-bedroom house", "Clean after moving out", "Office cleaning"],
  gardening: ["Cut the grass", "Trim hedges and weed the garden", "Clear an overgrown yard", "Weekly garden care"],
  plumbing: ["Fix a leaking tap", "Unblock a drain or toilet", "Fix or install a geyser", "Fix a burst pipe"],
  electrical: ["Fix a power fault", "Install lights or plugs", "Wire a new room", "Fix a stove or oven connection"],
  moving: ["Move house", "Move a few items", "Help loading a truck", "Move office furniture"],
  "hair-styling": ["Haircut at home", "Braids", "Wash and style", "Kids haircuts"],
  handyman: ["Fix a door or lock", "Hang shelves or curtains", "Assemble furniture", "Small repairs around the house"],
  driving: ["Deliver a parcel", "Pick up and drop off items", "Driver for the day", "Collect shopping"],
};
export const GENERIC_TEMPLATES = ["Help needed today", "Small job at home", "Job at my business"];

export interface Area {
  city: string;
  lat: number;
  lng: number;
  suburbs: string[];
}

/** City-centre coordinates power the ~40 km "workers near this job" radius only. */
export const AREAS: Area[] = [
  {
    city: "Harare",
    lat: -17.8292,
    lng: 31.0522,
    suburbs: [
      "Avondale", "Belvedere", "Borrowdale", "Budiriro", "Glen Lorne", "Glen View", "Greendale", "Hatfield",
      "Highfield", "Highlands", "Kuwadzana", "Mabelreign", "Marlborough", "Mbare", "Mount Pleasant",
      "Msasa", "Waterfalls", "Warren Park", "Westgate", "City Centre",
    ],
  },
  { city: "Chitungwiza", lat: -18.0127, lng: 31.0756, suburbs: ["Seke", "Zengeza", "St Mary’s", "Makoni"] },
  { city: "Ruwa", lat: -17.8897, lng: 31.2447, suburbs: ["Ruwa"] },
  { city: "Norton", lat: -17.8833, lng: 30.7, suburbs: ["Norton"] },
  {
    city: "Bulawayo",
    lat: -20.1325,
    lng: 28.6265,
    suburbs: ["City Centre", "Suburbs", "Hillside", "Burnside", "Bradfield", "Nkulumane", "Pumula", "Entumbane", "Cowdray Park"],
  },
  { city: "Mutare", lat: -18.9707, lng: 32.6709, suburbs: ["City Centre", "Dangamvura", "Sakubva", "Murambi"] },
  { city: "Gweru", lat: -19.45, lng: 29.8167, suburbs: ["City Centre", "Mkoba", "Senga"] },
];

export const WHEN_CHOICES: string[] = ["Today", "Tomorrow", "This week", "I’m flexible"];

export interface PostDraft {
  category?: string;
  title: string;
  description: string;
  photos: string[];
  city?: string;
  suburb?: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
  when?: string;
  budget?: number | null; // null = "let workers suggest"
  workers: number;
}

export const emptyDraft = (): PostDraft => ({ title: "", description: "", photos: [], address: "", workers: 1 });

const DRAFT_KEY = "pj_post_draft";
export function saveDraft(d: PostDraft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    /* best effort */
  }
}
export function loadDraft(): PostDraft | null {
  try {
    const v = localStorage.getItem(DRAFT_KEY);
    if (!v) return null;
    const d = JSON.parse(v) as PostDraft;
    return d && (d.title || d.category) ? { ...emptyDraft(), ...d } : null;
  } catch {
    return null;
  }
}
export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* best effort */
  }
}

/** "$120" / "$120.50", or null when missing. */
export const money = (v: string | number | null | undefined): string | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `$${Number.isInteger(n) ? n.toLocaleString() : n.toFixed(2)}`;
};

/** A range, a single figure, or null. Never "$?–?". */
export const budgetLabel = (min: string | number | null | undefined, max: string | number | null | undefined): string | null => {
  const lo = money(min);
  const hi = money(max);
  if (lo && hi) return lo === hi ? lo : `${lo}–${hi}`;
  return lo ?? hi ?? null;
};

/** "pet-care" → "Pet care", for places that only have the slug. Real names pass through. */
export const prettyCategory = (s: string | null | undefined): string | null => {
  if (!s) return null;
  if (s !== s.toLowerCase()) return s;
  const t = s.replace(/-/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export function agoShort(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

