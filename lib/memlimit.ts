/** In-memory fixed-window counters, one set per server instance (the layer a database outage can't switch off). */

const mem = new Map<string, { count: number; until: number }>();
let lastSweep = 0;

export function memHit(bucket: string, windowSec: number): number {
  const now = Date.now();
  if (now - lastSweep > 30_000 || mem.size > 20_000) {
    lastSweep = now;
    for (const [k, v] of mem) if (v.until <= now) mem.delete(k);
  }
  const cur = mem.get(bucket);
  if (cur && cur.until > now) {
    cur.count += 1;
    return cur.count;
  }
  mem.set(bucket, { count: 1, until: now + windowSec * 1000 });
  return 1;
}

/** For tests: forget every in-memory counter. */
export function resetMemoryLimits(): void {
  mem.clear();
}
