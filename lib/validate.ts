import type { NextRequest } from "next/server";
import { z, type ZodType } from "zod";
import { HttpError } from "@/lib/http";

/**
 * Parse + validate a JSON request body against a zod schema. Throws HttpError(400)
 * (caught by safe()) with a readable message on malformed JSON or schema mismatch.
 * Use instead of hand-rolled `try { body = await req.json() }` + ad-hoc checks.
 */
export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError("Invalid JSON body", 400);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path?.join(".");
    throw new HttpError(path ? `${path}: ${first.message}` : first?.message || "Invalid request body", 400);
  }
  return result.data;
}

/** Common reusable field schemas. */
export const zMoney = z.number().finite().nonnegative().max(1_000_000);
export const zShortText = z.string().trim().min(1).max(200);
export const zLongText = z.string().trim().max(5000);
export const zUuid = z.string().uuid();

/**
 * A number from a client, as a number or a numeric string. NEVER pass a client's value to the
 * database unchecked: Postgres accepts the text 'NaN' as a numeric, and NaN counts as larger than
 * every number, so one NaN price once made a wallet balance that could pay for anything.
 */
export const zNumeric = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v), z.number().finite().min(min).max(max));
export const zLat = z.number().finite().min(-90).max(90);
export const zLng = z.number().finite().min(-180).max(180);
/** Any date/time text the browser and Postgres both understand. */
export const zDateText = z.string().max(64).refine((v) => !Number.isNaN(Date.parse(v)), "Enter a valid date");
