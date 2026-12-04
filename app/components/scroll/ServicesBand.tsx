"use client";

import { SERVICES } from "../../lib/places";
import { SidewaysText } from "./effects";

/** Big band of trade names sliding sideways with the scroll (home page and every content page). */
export default function ServicesBand() {
  const names = SERVICES.map((s) => s.plural.split(" and ")[0]);
  return (
    <section aria-label="Kinds of work on PocketJobs" className="bg-white py-14 sm:py-20 text-pj-blue-700">
      <SidewaysText className="text-[64px] sm:text-[110px] lg:text-[150px]" rows={[names.slice(0, 10), names.slice(10, 20)]} />
    </section>
  );
}
