import { neon, neonConfig } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to .env.local");
}

/*
 * Local staging only: NEON_FETCH_ENDPOINT sends queries to a Postgres bridge on this machine
 * (security tests run against a throwaway local database). Only localhost addresses are honoured,
 * so the setting can never redirect production queries anywhere else.
 */
const localEndpoint = process.env.NEON_FETCH_ENDPOINT;
if (localEndpoint && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(localEndpoint)) {
  neonConfig.fetchEndpoint = localEndpoint;
}

/**
 * Neon serverless SQL client (HTTP). Use as a tagged template:
 *   const rows = await sql`SELECT * FROM users WHERE id = ${id}`;
 * Values interpolated in the template are sent as parameters (safe from injection).
 */
export const sql = neon(process.env.DATABASE_URL);
