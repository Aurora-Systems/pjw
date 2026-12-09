import type { NextRequest } from "next/server";

// Cloudflare's published edge ranges (https://www.cloudflare.com/ips/). pocketjobs.co is proxied
// through Cloudflare to Netlify, so Netlify sees a Cloudflare address, not the visitor's.
const CF_V4 = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18",
  "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17",
  "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
];
const CF_V6 = ["2400:cb00:", "2606:4700:", "2803:f800:", "2405:b500:", "2405:8100:", "2a06:98c", "2a06:98d", "2a06:98e", "2a06:98f", "2c0f:f248:"];

function v4ToInt(ip: string): number | null {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const s of p) {
    if (!/^\d{1,3}$/.test(s)) return null;
    const v = Number(s);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}
const CF_V4_RANGES = CF_V4.map((c) => {
  const [base, bits] = c.split("/");
  const start = v4ToInt(base)!;
  return [start, start + 2 ** (32 - Number(bits)) - 1] as const;
});

export function isCloudflareEdge(ip: string): boolean {
  const v4 = v4ToInt(ip);
  if (v4 != null) return CF_V4_RANGES.some(([a, b]) => v4 >= a && v4 <= b);
  const lower = ip.toLowerCase();
  return CF_V6.some((p) => lower.startsWith(p));
}

/**
 * The caller's IP, as far as it can be trusted.
 * - Netlify sets x-nf-client-connection-ip itself (a caller can't fake it): the address that
 *   connected to Netlify.
 * - When that address is a Cloudflare edge, the request came through Cloudflare, which puts the
 *   real visitor in cf-connecting-ip (overwriting anything the visitor sent). Only then is that
 *   header trusted, so someone calling Netlify directly can't use it to pick their own address.
 * - x-forwarded-for is a last resort (local development): its first entry is caller-chosen.
 */
export function clientIp(req: NextRequest): string {
  const nf = req.headers.get("x-nf-client-connection-ip")?.trim();
  if (nf) {
    const cf = req.headers.get("cf-connecting-ip")?.trim();
    return cf && isCloudflareEdge(nf) ? cf : nf;
  }
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}
