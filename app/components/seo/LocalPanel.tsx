import type { LocalStats } from "../../lib/localStats";

const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
};

/**
 * Live, server-rendered local numbers for an SEO page. Shows only what is true right now: it never
 * invents a count, a price or a review. Sections with nothing real to show are left out.
 */
export default function LocalPanel({
  stats,
  plural,
  place,
}: {
  stats: LocalStats;
  plural: string;
  place: string;
}) {
  const tiles: { value: string; label: string }[] = [];
  if (stats.workers > 0) tiles.push({ value: String(stats.workers), label: `${plural} on PocketJobs near ${place}` });
  if (stats.verified > 0) tiles.push({ value: String(stats.verified), label: "with a verified ID" });
  if (stats.rating != null && stats.ratedWorkers > 0) tiles.push({ value: `${stats.rating.toFixed(1)} ★`, label: `average rating (${stats.ratedWorkers} rated)` });
  if (stats.jobs30d > 0) tiles.push({ value: String(stats.jobs30d), label: "jobs posted in the last 30 days" });

  return (
    <>
      {tiles.length > 0 && (
        <section className="mt-12" aria-label={`PocketJobs in ${place} right now`}>
          <h2 className="text-2xl font-bold text-pj-slate-900">PocketJobs in {place} right now</h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-2xl border border-pj-slate-200 p-4">
                <div className="text-2xl font-extrabold text-pj-slate-900">{t.value}</div>
                <div className="mt-1 text-sm text-pj-slate-500">{t.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-12">
        <h2 className="text-2xl font-bold text-pj-slate-900">How much does it cost?</h2>
        {stats.price ? (
          <p className="mt-4 text-lg leading-relaxed">
            Based on {stats.price.sample} real hires on PocketJobs{stats.price.scope === "town" ? ` in ${place}` : " across Zimbabwe"} in the last
            year, most people paid between <strong>${stats.price.low}</strong> and <strong>${stats.price.high}</strong>, and the typical
            price was <strong>${stats.price.typical}</strong> (USD). The final price is agreed between you and the worker before the job.
          </p>
        ) : (
          <p className="mt-4 text-lg leading-relaxed">
            Prices depend on the job. Post yours for free and workers send you their price, so you can compare offers before you hire anyone.
            You pay the worker in cash when the job is done.
          </p>
        )}
      </section>

      {stats.recent.length > 0 && (
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-pj-slate-900">Recent jobs near {place}</h2>
          <ul className="mt-4 divide-y divide-pj-slate-100 rounded-2xl border border-pj-slate-200">
            {stats.recent.map((r, i) => (
              <li key={i} className="flex items-start justify-between gap-4 p-4">
                <div>
                  <div className="font-semibold text-pj-slate-900">{r.title}</div>
                  <div className="text-sm text-pj-slate-500">
                    {[r.area, `posted ${ago(r.created_at)}`].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-pj-slate-100 px-3 py-1 text-xs font-semibold text-pj-slate-600">
                  {r.status === "completed" ? "Done" : r.status === "open" ? "Taking offers" : "Hired"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
