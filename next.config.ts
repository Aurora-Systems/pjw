import type { NextConfig } from "next";

/**
 * Content-Security-Policy: the list of places a page may load code, styles, images, media and
 * connections from. Anything else is refused by the browser, so injected markup can't pull in
 * a script from an attacker's server or send data to one.
 *
 * Every host below is one the site really uses (checked by loading the pages in a browser and
 * recording every request):
 * - Google Maps JS (maps, live tracking): maps.googleapis.com plus its tile/image hosts.
 * - Pocky's voice (ElevenLabs): its API and LiveKit sockets, and one exact audio-resampling
 *   worklet file it loads from jsDelivr (pinned by version, not the whole CDN).
 * - Cloudflare Web Analytics, which Cloudflare injects in front of the site.
 * - Photos and films: our own CDN (cdn.pocketjobs.co), Unsplash, Pexels, Google avatars.
 * - Uploads go straight to Cloudflare R2 by presigned URL (*.r2.cloudflarestorage.com).
 *
 * 'unsafe-inline' scripts: Next.js writes its page data as inline <script> tags and the theme
 * script must run before first paint, so inline scripts are allowed. Removing that needs a
 * per-request nonce, which makes every page dynamic (no CDN caching) — a performance trade we
 * have not made. 'unsafe-eval' is NOT allowed, and nothing may load from any other origin.
 * Outside production, Next's dev server needs eval for fast refresh, so it gets that only.
 */
const isProd = process.env.NODE_ENV === "production";

const ELEVENLABS_WORKLET = "https://cdn.jsdelivr.net/npm/@alexanderolsen/libsamplerate-js@2.1.2/dist/libsamplerate.worklet.js";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} blob: https://maps.googleapis.com https://static.cloudflareinsights.com ${ELEVENLABS_WORKLET}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://cdn.pocketjobs.co https://images.unsplash.com https://lh3.googleusercontent.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.r2.cloudflarestorage.com",
  "media-src 'self' data: blob: https://cdn.pocketjobs.co https://videos.pexels.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  [
    "connect-src 'self'",
    "https://*.r2.cloudflarestorage.com https://cdn.pocketjobs.co",
    "https://maps.googleapis.com https://*.googleapis.com https://*.gstatic.com",
    "https://api.elevenlabs.io wss://api.elevenlabs.io https://livekit.rtc.elevenlabs.io wss://livekit.rtc.elevenlabs.io",
    "https://cloudflareinsights.com",
    isProd ? "" : "ws://localhost:* http://localhost:*",
  ].filter(Boolean).join(" "),
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
  "report-uri /api/csp-report",
].join("; ");

/**
 * Safe roll-out: in report-only mode the browser only REPORTS what the policy would block
 * (to /api/csp-report, logged as "csp.violation") and blocks nothing, except framing, which stays
 * enforced. This is the default; once the logs show no real violations, set CSP_ENFORCE=true.
 */
// Report-only unless CSP_ENFORCE=true (CSP_REPORT_ONLY=true always forces report-only).
const reportOnly = process.env.CSP_REPORT_ONLY === "true" || process.env.CSP_ENFORCE !== "true";
const cspHeaders = (policy: string, ancestors: string) =>
  reportOnly
    ? [
        { key: "Content-Security-Policy-Report-Only", value: policy },
        { key: "Content-Security-Policy", value: `frame-ancestors ${ancestors}` },
      ]
    : [{ key: "Content-Security-Policy", value: policy }];

/**
 * Security headers on every page and API response.
 * - CSP (above); frame-ancestors / X-Frame-Options: no other site can put PocketJobs (or the
 *   admin console) inside a frame to trick someone into clicking (clickjacking).
 * - Permissions-Policy: only this site may ask for the camera, microphone (Pocky) and location
 *   (maps, live tracking); nothing embedded may.
 * - HSTS is already sent by Netlify on every response (max-age one year), so it isn't repeated.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  ...cspHeaders(csp, "'none'"),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

/** The "how it works" films are shown in an iframe on our own home page, so we (only) may frame them. */
const filmHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  ...cspHeaders(csp.replace("frame-ancestors 'none'", "frame-ancestors 'self'"), "'self'"),
];

const nextConfig: NextConfig = {
  // Don't advertise the framework and version to scanners.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Listed after the catch-all so these values win for the film pages.
      { source: "/videos/:file*", headers: filmHeaders },
    ];
  },
};

export default nextConfig;
