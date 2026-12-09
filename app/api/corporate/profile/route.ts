import type { NextRequest } from "next/server";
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

/** PATCH /api/corporate/profile — submit/update company KYC details. */
export const PATCH = safe(async (req: NextRequest) => {
  const auth = await getAuth(req);
  if (!auth) return error("Unauthorized", 401);
  await rateLimit(`corporate:${auth.sub}`, 20, 3600);
  if (auth.role !== "corporate") return error("Corporate accounts only", 403);

  let body: {
    company_name?: string;
    company_reg_no?: string;
    submit_kyc?: boolean;
    account_type?: "individual" | "company";
  };
  try {
    body = await req.json();
  } catch {
    return error("Invalid JSON body");
  }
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
