"use client";

import { SERVICES } from "../../lib/places";
import { SidewaysText } from "./effects";

/** Big band of trade names sliding sideways with the scroll (home page and every content page). */
export default function ServicesBand() {
  // every trade, three rows; short names so several fit on a phone screen
  const names = SERVICES.map((s) => s.plural.split(" and ")[0].replace(/^mobile /, "").replace(/ services$/, ""));
  const third = Math.ceil(names.length / 3);
  return (
    <section aria-label="Kinds of work on PocketJobs" className="bg-white py-12 sm:py-16 text-pj-blue-700 space-y-1">
      <SidewaysText className="text-[34px] sm:text-[64px] lg:text-[88px]" rows={[names.slice(0, third), names.slice(third, third * 2), names.slice(third * 2)]} />
    </section>
  );
}
