import { json, preflight, safe } from "@/lib/http";
import { APP_STORE_ID, APP_STORE_URL, PLAY_STORE_URL } from "@/app/lib/appStores";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** The version live in the App Store right now, from Apple's public lookup. null if unknown. */
async function liveIosVersion(): Promise<string | null> {
  try {
    // Apple's lookup sits behind its own CDN and can serve the old version for hours after a
    // release; a per-minute cache-buster makes it answer with what is live now.
    const res = await fetch(`https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=us&_=${Math.floor(Date.now() / 60000)}`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const out = (await res.json()) as { results?: { version?: string }[] };
    const v = out.results?.[0]?.version;
    return typeof v === "string" && /^\d+(\.\d+){0,3}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

const envVersion = (v: string | undefined) => (v && /^\d+(\.\d+){0,3}$/.test(v.trim()) ? v.trim() : null);

/**
 * GET /api/app-version: public. The app asks on launch whether a newer version is out.
 * - latest: the version people can actually download, so the prompt never points at an update
 *   that isn't in the store yet. iOS reads it from the App Store; Android from APP_ANDROID_LATEST
 *   (no public Play lookup), and stays quiet until that is set.
 * - min: below this, the prompt can't be dismissed (APP_MIN_VERSION / APP_ANDROID_MIN; unset = never).
 */
export const GET = safe(async () => {
  return json(
    {
      ios: { latest: await liveIosVersion(), min: envVersion(process.env.APP_MIN_VERSION), url: APP_STORE_URL },
      android: {
        latest: envVersion(process.env.APP_ANDROID_LATEST),
        min: envVersion(process.env.APP_ANDROID_MIN),
        url: PLAY_STORE_URL,
      },
    },
    { edgeCacheSeconds: 900 },
  );
});
