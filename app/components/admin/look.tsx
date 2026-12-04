"use client";

/* Small building blocks for the admin look (see admin.css). */

const P = {
  flag: "M4 21V4m0 0h11l-1.5 4L15 12H4",
  user: "M15.75 7a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.25a7.5 7.5 0 0 1 15 0",
  card: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 6h3m-3.75 3.75h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v9.75a2.25 2.25 0 0 0 2.25 2.25Z",
  scale: "M12 3v18m-7.5 0h15M5.25 7.5 2.25 15a3 3 0 0 0 6 0L5.25 7.5Zm0 0h13.5m0 0L15.75 15a3 3 0 0 0 6 0l-3-7.5ZM12 3l-6.75 4.5M12 3l6.75 4.5",
  help: "M9.88 9.5a2.25 2.25 0 1 1 3.06 2.1c-.56.22-.94.75-.94 1.36v.54M12 17.25h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  chat: "M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.12 2.99 2.7 3.22 1.09.16 2.19.28 3.3.37V21l4.18-4.18c.28-.28.66-.44 1.06-.45a48.3 48.3 0 0 0 5.83-.48c1.6-.24 2.73-1.63 2.73-3.23V6.74c0-1.6-1.13-2.99-2.73-3.22A48.4 48.4 0 0 0 12 3c-2.39 0-4.74.18-7.03.52C3.38 3.75 2.25 5.14 2.25 6.74v6.02Z",
  star: "M11.48 3.5a.56.56 0 0 1 1.04 0l2.12 5.11c.08.2.27.33.48.35l5.52.44c.5.04.7.66.32.99l-4.2 3.6a.56.56 0 0 0-.18.56l1.28 5.39a.56.56 0 0 1-.84.61l-4.73-2.89a.56.56 0 0 0-.59 0l-4.73 2.89a.56.56 0 0 1-.84-.61l1.28-5.39a.56.56 0 0 0-.18-.56l-4.2-3.6a.56.56 0 0 1 .32-.99l5.52-.44a.56.56 0 0 0 .48-.35l2.12-5.11Z",
  briefcase: "M20.25 14.15v4.25c0 1.09-.79 2.03-1.88 2.18-2.08.28-4.21.42-6.37.42s-4.29-.14-6.37-.42c-1.08-.15-1.88-1.09-1.88-2.18v-4.25m16.5 0a2.18 2.18 0 0 0 .75-1.66V8.71c0-1.07-.76-2-1.82-2.16a48.5 48.5 0 0 0-3.48-.4M20.25 14.15c-.29.25-.63.44-1.02.57-2.27.75-4.69 1.16-7.23 1.16s-4.96-.41-7.23-1.16a2.97 2.97 0 0 1-1.02-.57m0 0A2.18 2.18 0 0 1 3 12.49V8.71c0-1.07.76-2 1.82-2.16a48.5 48.5 0 0 1 3.48-.4m7.5 0V5.25A2.25 2.25 0 0 0 13.5 3h-3a2.25 2.25 0 0 0-2.25 2.25v.9m7.5 0a48.7 48.7 0 0 0-7.5 0",
  clock: "M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  search: "m21 21-5.2-5.2m0 0A7.5 7.5 0 1 0 5.2 5.2a7.5 7.5 0 0 0 10.6 10.6Z",
  bell: "M14.86 17.08a24 24 0 0 0 5.45-1.31A8.97 8.97 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.97 8.97 0 0 1-2.31 6.02c1.73.64 3.56 1.09 5.45 1.31m5.72 0a24.3 24.3 0 0 1-5.72 0m5.72 0a3 3 0 1 1-5.72 0",
  moon: "M21.75 15A9.72 9.72 0 0 1 18 15.75 9.75 9.75 0 0 1 8.25 6c0-1.33.27-2.6.75-3.75A9.75 9.75 0 0 0 2.25 12 9.75 9.75 0 0 0 12 21.75 9.75 9.75 0 0 0 21.75 15Z",
  sun: "M12 3v2.25m6.36.39-1.59 1.59M21 12h-2.25m-.39 6.36-1.59-1.59M12 18.75V21m-4.77-4.23-1.59 1.59M5.25 12H3m4.23-4.77L5.64 5.64M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z",
  arrow: "m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25",
  close: "M6 18 18 6M6 6l12 12",
  chev: "m8.25 4.5 7.5 7.5-7.5 7.5",
  check: "m4.5 12.75 6 6 9-13.5",
  logout: "M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9",
  mail: "M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.24a2.25 2.25 0 0 1-1.07 1.92l-7.5 4.61a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.92V6.75",
} as const;
export type AIconName = keyof typeof P;

export function AIcon({ name, className = "" }: { name: AIconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}

const AV_COLOURS = ["#2563EB", "#0EA5E9", "#7C3AED", "#D97706", "#059669", "#DC2626", "#DB2777", "#0F766E"];
export function initials(name?: string | null) {
  const parts = (name || "?").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** A round avatar: the photo when there is one, otherwise coloured initials (stable per name). */
export function AAvatar({ name, src, size = 40 }: { name?: string | null; src?: string | null; size?: number }) {
  const n = name || "?";
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  return (
    <span className="pja-av" style={{ width: size, height: size, background: AV_COLOURS[h % AV_COLOURS.length], fontSize: size * 0.33 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : initials(n)}
    </span>
  );
}

export type Tone = "blue" | "green" | "sun" | "red" | "violet" | "slate";

export function Tag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`pja-tag tone-${tone}`}>{children}</span>;
}

export function Chip({ tone, icon }: { tone: Tone; icon: AIconName }) {
  return (
    <span className={`pja-chip tone-${tone}`}>
      <AIcon name={icon} />
    </span>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="pja-title">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** A half-circle gauge for a percentage. */
export function Gauge({ pct, label, sub }: { pct: number; label: string; sub: string }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const len = Math.PI * 80;
  return (
    <div className="pja-gauge">
      <svg viewBox="0 0 200 120" aria-hidden="true">
        <path d="M20 110 A80 80 0 0 1 180 110" fill="none" stroke="var(--a-inset)" strokeWidth="18" strokeLinecap="round" />
        <path
          d="M20 110 A80 80 0 0 1 180 110"
          fill="none"
          stroke="var(--a-accent)"
          strokeWidth="18"
          strokeLinecap="round"
          strokeDasharray={`${(len * p) / 100} ${len}`}
        />
      </svg>
      <b>{p}%</b>
      <span>{label}</span>
      <small>{sub}</small>
    </div>
  );
}

export const ago = (iso?: string | null) => {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};
