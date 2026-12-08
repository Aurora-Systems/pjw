import { sql } from "@/lib/db";
import type { UserRole } from "@/lib/auth";

/**
 * Admin test accounts: "Open as client" / "Open as service provider" in the admin console.
 *
 * Each admin gets one test client and one test service provider, created on first use. They are
 * ordinary accounts (no admin powers) marked by an email on a reserved, undeliverable domain, so
 * no schema change is needed and nothing can ever be sent to them.
 *
 * Test accounts live in their own little world: they only see, book, message and make offers to
 * other test accounts, their jobs never alert real workers, and they are left out of public lists.
 * So an admin can try every flow end to end without a real worker paying to answer a fake job.
 */
export const TEST_DOMAIN = "test-accounts.pocketjobs.invalid";
/** For SQL: `COALESCE(u.email, '') LIKE $n` with this value means "is a test account". */
export const TEST_EMAIL_LIKE = `%@${TEST_DOMAIN}`;

export type TestKind = "customer" | "provider";

export function testEmail(adminId: string, kind: TestKind): string {
  return `${kind === "customer" ? "client" : "provider"}-${adminId}@${TEST_DOMAIN}`;
}

export function isTestEmail(email: string | null | undefined): boolean {
  return !!email && email.toLowerCase().endsWith(`@${TEST_DOMAIN}`);
}

/** Whether the user is an admin test account. */
export async function isTestUser(userId: string): Promise<boolean> {
  const rows = await sql`SELECT email FROM users WHERE id = ${userId}`;
  return isTestEmail(rows[0]?.email as string | null);
}

/** True when both users are test accounts or both are real. Unknown users count as real. */
export async function sameWorld(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([isTestUser(a), isTestUser(b)]);
  return x === y;
}

/**
 * Find or create this admin's test account of the given kind. The test account borrows the admin's
 * photo (the app requires one) and city; the provider starts un-onboarded, so the admin walks the
 * real onboarding the first time.
 */
export async function ensureTestAccount(adminId: string, kind: TestKind): Promise<{ id: string; created: boolean }> {
  const email = testEmail(adminId, kind);
  const found = await sql`SELECT id, role FROM users WHERE email = ${email}`;
  if (found.length > 0) {
    // Keep it on the side it was made for (a role switch inside the test account is allowed, but
    // "Open as client" should always land in client mode).
    if (found[0].role !== kind) await sql`UPDATE users SET role = ${kind as UserRole} WHERE id = ${found[0].id}`;
    if (kind === "provider") await sql`INSERT INTO provider_profiles (user_id) VALUES (${found[0].id}) ON CONFLICT DO NOTHING`;
    return { id: String(found[0].id), created: false };
  }
  const admin = await sql`SELECT full_name, avatar_url, city FROM users WHERE id = ${adminId}`;
  const first = String(admin[0]?.full_name ?? "Admin").split(/\s+/)[0];
  const name = `${first} (test ${kind === "customer" ? "client" : "provider"})`;
  const rows = await sql`
    INSERT INTO users (email, full_name, role, avatar_url, city)
    VALUES (${email}, ${name}, ${kind as UserRole}, ${admin[0]?.avatar_url ?? null}, ${admin[0]?.city ?? null})
    RETURNING id
  `;
  const id = String(rows[0].id);
  if (kind === "provider") await sql`INSERT INTO provider_profiles (user_id) VALUES (${id}) ON CONFLICT DO NOTHING`;
  return { id, created: true };
}
