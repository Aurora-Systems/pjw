// Runs before every Netlify build (netlify.toml). Applies the additive, idempotent schema steps the
// deployed code expects, so a deploy never waits on a manual migration. Every statement is
// CREATE ... IF NOT EXISTS / ADD COLUMN IF NOT EXISTS: re-running changes nothing, and no existing
// row or column is altered. If a step fails the build fails, so the previous deploy stays live.
// Also reports (read-only) whether the optional wallet_tx_amount_nonzero rule is present; the code
// copes either way (lib/wallet.ts).
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.log("build-migrate: DATABASE_URL not set, skipping");
  process.exit(0);
}
const sql = neon(process.env.DATABASE_URL);

const steps = [
  // scripts/migrate-festive-gifts.mjs
  `CREATE TABLE IF NOT EXISTS festive_gifts (
     user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     season text NOT NULL,
     free_wins int NOT NULL DEFAULT 1 CHECK (free_wins BETWEEN 0 AND 5),
     opened_at timestamptz NOT NULL DEFAULT now(),
     PRIMARY KEY (user_id, season)
   )`,
  // scripts/migrate-sessions-mfa.mjs
  `CREATE TABLE IF NOT EXISTS auth_sessions (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     refresh_hash TEXT NOT NULL,
     prev_hash TEXT,
     rotated_at TIMESTAMPTZ,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     expires_at TIMESTAMPTZ NOT NULL,
     revoked_at TIMESTAMPTZ,
     revoked_reason TEXT,
     mfa_at TIMESTAMPTZ,
     user_agent TEXT,
     token_version INT NOT NULL DEFAULT 0
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_auth_sessions_refresh ON auth_sessions(refresh_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_auth_sessions_prev ON auth_sessions(prev_hash) WHERE prev_hash IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id)`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled_at TIMESTAMPTZ`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_last_step BIGINT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_recovery TEXT[]`,
];

for (const s of steps) {
  await sql.query(s);
  console.log("build-migrate ok:", s.replace(/\s+/g, " ").slice(0, 70));
}

const rule = await sql.query(
  `SELECT count(*)::int AS n FROM pg_constraint WHERE conname = 'wallet_tx_amount_nonzero'`,
);
console.log("build-migrate: wallet_tx_amount_nonzero present =", (rule[0]?.n ?? 0) > 0);
console.log("build-migrate: DONE");
