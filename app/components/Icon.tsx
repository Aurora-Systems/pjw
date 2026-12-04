import { ICON, type IconName } from "../lib/postJob";

/** An outline (Heroicons-style) icon by name. */
export default function Icon({ name, className = "h-6 w-6", strokeWidth = 1.7 }: { name: IconName; className?: string; strokeWidth?: number }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON[name]} />
    </svg>
  );
}
