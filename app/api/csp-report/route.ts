import { NextResponse } from "next/server";
import { overIpLimit, preflight } from "@/lib/http";
import { securityEvent } from "@/lib/observability";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/csp-report — browsers send Content-Security-Policy violation reports here (the
 * policy's report-uri). Each one is logged as a security event so a blocked resource shows up in
 * the logs; nothing is stored. Public by design (browsers send these without signing in), so it
 * is capped per address, keeps only a few short fields, and always answers 204.
 */
export async function POST(req: Request) {
  if (overIpLimit(req, "csp-report", 30)) return new NextResponse(null, { status: 204 });
  try {
    const text = (await req.text()).slice(0, 8000);
    const body = JSON.parse(text) as Record<string, unknown>;
    // Old format: { "csp-report": {...} }. Reporting API: [{ type, body: {...} }].
    const list = Array.isArray(body) ? body.map((r) => (r as { body?: unknown }).body) : [body["csp-report"] ?? body];
    for (const r of list.slice(0, 5)) {
      const v = (r ?? {}) as Record<string, unknown>;
      const pick = (...keys: string[]) => {
        for (const k of keys) if (typeof v[k] === "string") return (v[k] as string).slice(0, 200);
        return undefined;
      };
      securityEvent("csp.violation", {
        directive: pick("violated-directive", "effective-directive", "effectiveDirective"),
        blocked: pick("blocked-uri", "blockedURL"),
        page: pick("document-uri", "documentURL")?.split("?")[0],
        disposition: pick("disposition"),
      });
    }
  } catch {
    /* malformed report: ignore */
  }
  return new NextResponse(null, { status: 204 });
}
