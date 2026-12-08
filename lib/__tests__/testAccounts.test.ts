import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

process.env.JWT_SECRET ||= "test";
process.env.DATABASE_URL ||= "postgresql://u:p@127.0.0.1:1/db";
const { isTestEmail, testEmail, TEST_DOMAIN } = await import("../testAccounts");

const src = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");

describe("admin test accounts", () => {
  it("live on a reserved, undeliverable domain", () => {
    expect(TEST_DOMAIN.endsWith(".invalid")).toBe(true);
    expect(testEmail("abc", "customer")).toBe(`client-abc@${TEST_DOMAIN}`);
    expect(testEmail("abc", "provider")).toBe(`provider-abc@${TEST_DOMAIN}`);
    expect(isTestEmail(`client-abc@${TEST_DOMAIN.toUpperCase()}`)).toBe(true);
    expect(isTestEmail("someone@gmail.com")).toBe(false);
    expect(isTestEmail(null)).toBe(false);
  });

  it("never trade with real people (keep these guards in place)", () => {
    expect(src("app/api/jobs/[id]/bids/route.ts")).toContain("sameWorld(");
    expect(src("app/api/bookings/route.ts")).toContain("sameWorld(");
    expect(src("app/api/conversations/route.ts")).toContain("sameWorld(");
    expect(src("app/api/jobs/route.ts")).toContain("TEST_EMAIL_LIKE, posterIsTest");
    expect(src("app/api/provider/jobs/route.ts")).toContain("TEST_EMAIL_LIKE");
    expect(src("app/api/providers/route.ts")).toContain("TEST_DOMAIN");
    expect(src("app/lib/homeJobs.ts")).toContain("@test-accounts.pocketjobs.invalid");
  });

  it("only an admin can open one, only their own, and it is audited", () => {
    const r = src("app/api/admin/test-session/route.ts");
    expect(r).toContain('requireRole(req, "admin")');
    expect(r).toContain("ensureTestAccount(admin.sub");
    expect(r).toContain("logAdminAction");
  });
});
