// Sessions that renew themselves (short sign-in tokens + a rotating refresh token per device) and
// admin two-step sign-in (authenticator app). Additive only: no existing column or row changes.
// Run:  node --env-file=.env.local scripts/migrate-sessions-mfa.mjs
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);

const stmts = [
  // One row per signed-in device. Only a hash of the refresh token is kept.
  `CREATE TABLE IF NOT EXISTS auth_sessions (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     refresh_hash TEXT NOT NULL,
     prev_hash TEXT,                       -- the previous refresh token's hash (reuse detection)
     rotated_at TIMESTAMPTZ,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     last_used_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     expires_at TIMESTAMPTZ NOT NULL,
     revoked_at TIMESTAMPTZ,
     revoked_reason TEXT,
     mfa_at TIMESTAMPTZ,                   -- when this session last passed the admin code check
     user_agent TEXT,
     token_version INT NOT NULL DEFAULT 0  -- the user's token_version when signed in; a bump ends the session
   )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_auth_sessions_refresh ON auth_sessions(refresh_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_auth_sessions_prev ON auth_sessions(prev_hash) WHERE prev_hash IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id)`,

  // Admin authenticator: encrypted secret, when it was switched on, last code step used (a code
  // works once), and hashed one-time recovery codes.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled_at TIMESTAMPTZ`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_last_step BIGINT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_recovery TEXT[]`,
];

for (const s of stmts) {
  await sql.query(s);
  console.log("ok:", s.split("\n")[0].slice(0, 80));
}
console.log("DONE");
