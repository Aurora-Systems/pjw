import type { NextRequest } from "next/server";
import { rateLimit } from "@/lib/ratelimit";
import { getAuth } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import {
  isR2Configured,
  isPrivateStorageConfigured,
  newKey,
  newPrivateKey,
  presignPut,
  presignPrivatePut,
  publicUrl,
  attachmentLink,
  PRIVATE_REF,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_DOC_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/r2";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * POST /api/uploads — mint a short-lived presigned URL for a direct-to-R2 upload.
 * Body: { kind?, mime, size } where `size` is the exact byte length of the file.
 * `kind === "chat"` also accepts documents (pdf/doc/docx/txt); all other kinds are image-only.
 * Returns { key, uploadUrl, url } — the client PUTs exactly `size` bytes to `uploadUrl`
 * with header `Content-Type: <mime>`, then stores `url` (the public cdn.pocketjobs.co URL).
 *
 * `size` is validated here and signed into the URL (as Content-Length), so the upload
 * cannot exceed MAX_UPLOAD_BYTES even if the client check is bypassed.
 */
export const POST = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`upload:${auth.sub}`, 80, 3600);
  if (!isR2Configured()) return error("Image storage is not configured", 503);

  let body: { kind?: string; mime?: string; size?: number };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
  const kind = body.kind ?? "other";
  // Chat attachments may be an image OR a document; every other kind stays image-only.
  const isChat = kind === "chat";
  const allowed = isChat ? [...ALLOWED_IMAGE_TYPES, ...ALLOWED_DOC_TYPES] : ALLOWED_IMAGE_TYPES;

  const mime = body.mime;
  if (!mime) return error("mime is required");
  if (!allowed.includes(mime)) {
    return error(isChat ? "Unsupported file type" : "Unsupported image type");
  }

  const size = body.size;
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
    return error("size (byte length) is required");
  }
  if (size > MAX_UPLOAD_BYTES) {
    return error(isChat ? "File too large (max 6MB)" : "Image too large (max 6MB)", 413);
  }

  // Chat attachments are private when the private bucket is set up: `url` is then a reference to
  // store on the message (never a public link), and `view_url` a one-hour link for a preview.
  if (isChat && isPrivateStorageConfigured()) {
    const key = newPrivateKey("chat", auth.sub, mime);
    const uploadUrl = await presignPrivatePut(key, mime, size);
    const url = PRIVATE_REF + key;
    return json({ key, uploadUrl, url, view_url: await attachmentLink(url), private: true }, { status: 201 });
  }

  const key = newKey(kind, mime);
  const uploadUrl = await presignPut(key, mime, size);
  return json({ key, uploadUrl, url: publicUrl(key) }, { status: 201 });
});
