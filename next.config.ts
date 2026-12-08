import type { NextConfig } from "next";

/**
 * Security headers on every page and API response.
 * - frame-ancestors / X-Frame-Options: no other site can put PocketJobs (or the admin console)
 *   inside a frame to trick someone into clicking (clickjacking).
 * - Permissions-Policy: only this site may ask for the camera, microphone (Pocky) and location
 *   (maps, live tracking); nothing embedded may.
 * A full Content-Security-Policy would also need every script/connect source listed (Maps,
 * Sentry, ElevenLabs, PostHog, R2), so it is left for a separate, tested change.
 */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
