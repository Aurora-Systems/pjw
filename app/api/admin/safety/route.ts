import type { NextRequest } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { json, error, preflight, safe } from "@/lib/http";
import { parseBody } from "@/lib/validate";
import { logAdminAction } from "@/lib/admin-audit";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/**
 * The Safety inbox: everything someone has raised, in one list.
 *   report  — a person reported another person (user_reports, status 'open')
 *   chat    — a message flagged automatically for sharing contact details (messages.flagged)
 *   review  — a review its subject flagged as unfair or fake (reviews.flagged)
 *   dispute — an open booking dispute
 * Each source is read on its own and failures are tolerated, so one missing table never
 * empties the whole inbox.
 */
type Row = Record<string, unknown>;
const tolerant = async (q: Promise<Row[]>) => {
  try {
    return await q;
  } catch {
    return [] as Row[];
  }
};

export const GET = safe(async (req: NextRequest) => {
  await requireRole(req, "admin");
  const [reports, chats, reviews, disputes] = await Promise.all([
    tolerant(sql`
      SELECT r.id, r.reason, r.context, r.created_at,
             r.reported_id, rd.full_name AS reported_name,
             r.reporter_id, rp.full_name AS reporter_name
      FROM user_reports r
      LEFT JOIN users rd ON rd.id = r.reported_id
      LEFT JOIN users rp ON rp.id = r.reporter_id
      WHERE r.status = 'open'
      ORDER BY r.created_at DESC LIMIT 100
    ` as Promise<Row[]>),
    tolerant(sql`
      SELECT m.id, m.body, m.created_at, m.conversation_id,
             m.sender_id, s.full_name AS sender_name
      FROM messages m
      LEFT JOIN users s ON s.id = m.sender_id
      WHERE m.flagged = true
      ORDER BY m.created_at DESC LIMIT 100
    ` as Promise<Row[]>),
    tolerant(sql`
      SELECT v.id, v.rating, v.comment, v.flag_reason, v.created_at,
             v.subject_id, su.full_name AS subject_name,
             v.reviewer_id, re.full_name AS reviewer_name
      FROM reviews v
      LEFT JOIN users su ON su.id = v.subject_id
      LEFT JOIN users re ON re.id = v.reviewer_id
      WHERE v.flagged = true
      ORDER BY v.created_at DESC LIMIT 100
    ` as Promise<Row[]>),
    tolerant(sql`
      SELECT d.id, d.reason, d.amount, d.category, d.created_at, b.service
      FROM disputes d LEFT JOIN bookings b ON b.id = d.booking_id
      WHERE d.status = 'open'
      ORDER BY d.created_at DESC LIMIT 100
    ` as Promise<Row[]>),
  ]);
  return json({ reports, chats, reviews, disputes });
});

const actSchema = z.object({
  kind: z.enum(["report", "chat", "review"]),
  id: z.string().uuid(),
  /** report: dismiss (nothing to act on) or actioned (dealt with elsewhere, e.g. a ban).
   *  chat: cleared (seen, fine). review: keep (the flag is rejected, the review stays). */
  action: z.enum(["dismiss", "actioned", "cleared", "keep"]),
});

/** PATCH /api/admin/safety — close one item. Nothing is deleted; every close is audited. */
export const PATCH = safe(async (req: NextRequest) => {
  const admin = await requireRole(req, "admin");
  const body = await parseBody(req, actSchema);
  let rows: Row[] = [];
  if (body.kind === "report" && (body.action === "dismiss" || body.action === "actioned")) {
    const status = body.action === "dismiss" ? "dismissed" : "actioned";
    rows = (await sql`UPDATE user_reports SET status = ${status} WHERE id = ${body.id} RETURNING id`) as Row[];
  } else if (body.kind === "chat" && body.action === "cleared") {
    rows = (await sql`UPDATE messages SET flagged = false WHERE id = ${body.id} RETURNING id`) as Row[];
  } else if (body.kind === "review" && body.action === "keep") {
    rows = (await sql`UPDATE reviews SET flagged = false WHERE id = ${body.id} RETURNING id`) as Row[];
  } else {
    return error("That action does not apply to this item", 400);
  }
  if (rows.length === 0) return error("Not found", 404);
  await logAdminAction({
    admin_id: admin.sub,
    action: `safety.${body.kind}.${body.action}`,
    target_type: body.kind,
    target_id: body.id,
  });
  return json({ ok: true });
});
