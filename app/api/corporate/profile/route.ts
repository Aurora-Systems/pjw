import type { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody } from "@/lib/validate";
import { sql } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { json, error, preflight, safe } from "@/lib/http";

export const runtime = "nodejs";

export function OPTIONS(req: Request) {
  return preflight(req);
}

/** GET /api/corporate/profile — company account + KYC status. */
export const GET = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  if (auth.role !== "corporate") return error("Corporate accounts only", 403);

  const rows = await sql`
    SELECT id, full_name, email, company_name, company_reg_no, city, verification_status, account_type
    FROM users WHERE id = ${auth.sub}
  `;
  return json({ profile: rows[0] });
});

const companySchema = z.object({
  company_name: z.string().trim().max(200).nullish(),
  company_reg_no: z.string().trim().max(80).nullish(),
  submit_kyc: z.boolean().nullish(),
  account_type: z.string().max(20).nullish(),
});

/** PATCH /api/corporate/profile — submit/update company KYC details. */
export const PATCH = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`corporate:${auth.sub}`, 20, 3600);
  if (auth.role !== "corporate") return error("Corporate accounts only", 403);

  const body = await parseBody(req, companySchema);
  const accountType =
    body.account_type === "individual" || body.account_type === "company"
      ? body.account_type
      : null;

  const rows = await sql`
    UPDATE users SET
      company_name = COALESCE(${body.company_name ?? null}, company_name),
      company_reg_no = COALESCE(${body.company_reg_no ?? null}, company_reg_no),
      account_type = COALESCE(${accountType}, account_type),
      verification_status = CASE WHEN ${body.submit_kyc ?? false} THEN 'pending' ELSE verification_status END
    WHERE id = ${auth.sub}
    RETURNING id, full_name, email, company_name, company_reg_no, verification_status, account_type
  `;
  return json({ profile: rows[0] });
});
