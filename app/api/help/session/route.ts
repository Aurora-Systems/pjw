import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth";
import { json, preflight, safe } from "@/lib/http";
import { rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * GET /api/help/session — a one-time signed link to the PocketJobs help agent on ElevenLabs.
 *
 * The API key stays on the server; the browser only gets a short-lived signed URL for one
 * conversation. Signed-in users only, and rate-limited, because every conversation spends the
 * ElevenLabs account's credits. Returns { enabled: false } until ELEVENLABS_API_KEY and
 * ELEVENLABS_AGENT_ID are set, and the help buddy then uses its built-in answers.
 */
export const GET = safe(async (req: NextRequest) => {
  const me = await requireAuth(req);
  const key = process.env.ELEVENLABS_API_KEY;
  const agent = process.env.ELEVENLABS_AGENT_ID;
  if (!key || !agent) return json({ enabled: false });

  await rateLimit(`help:${me.sub}`, 20, 60 * 60); // 20 conversations an hour per person

  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agent)}`, {
    headers: { "xi-api-key": key },
    cache: "no-store",
  });
  if (!res.ok) {
    console.error(`[help] ElevenLabs signed URL failed (${res.status}):`, await res.text().catch(() => ""));
    return json({ enabled: false });
  }
  const { signed_url } = (await res.json()) as { signed_url?: string };
  return signed_url ? json({ enabled: true, signedUrl: signed_url }) : json({ enabled: false });
});
