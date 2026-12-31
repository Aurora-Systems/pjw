// Runs before every Netlify build (netlify.toml). Applies the additive, idempotent schema steps the
// deployed code expects, so a deploy never waits on a manual migration. Every statement is
// CREATE ... IF NOT EXISTS / ADD COLUMN IF NOT EXISTS (plus one first row for app_theme): re-running changes nothing, and no existing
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
  // scripts/migrate-push-devices.mjs (Firebase push: one row per phone)
  `CREATE TABLE IF NOT EXISTS push_devices (
     token text PRIMARY KEY,
     user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     platform text NOT NULL DEFAULT 'android',
     created_at timestamptz NOT NULL DEFAULT now(),
     last_seen_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_push_devices_user ON push_devices(user_id)`,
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
  // scripts/migrate-admin-wallet-types.mjs: the admin console's manual credit / top-up reversal
  // write ledger types the original rule didn't list, so those buttons failed. Widening the
  // list is additive (no existing row can break it); skipped when already done.
  `DO $$ BEGIN
     IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'wallet_tx_type_check'
                AND pg_get_constraintdef(oid) NOT LIKE '%admin_credit%') THEN
       ALTER TABLE wallet_transactions
         DROP CONSTRAINT wallet_tx_type_check,
         ADD CONSTRAINT wallet_tx_type_check CHECK (type = ANY (ARRAY[
           'topup', 'commission', 'commission_refund', 'boost', 'admin_credit', 'topup_reversal']));
     END IF;
   END $$`,
  // Tamper resistance: the admin audit log and the wallet ledger are append-only. Rows can be
  // added, never edited or deleted (the one exception: the running balance_after stamped onto a
  // ledger row right after it's written, see lib/wallet.ts). Stops a bug, a stolen admin session
  // or an injection from rewriting history. Changes no existing data.
  `CREATE OR REPLACE FUNCTION pj_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
   BEGIN
     IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'wallet_transactions'
        AND (to_jsonb(NEW) - 'balance_after') = (to_jsonb(OLD) - 'balance_after') THEN
       RETURN NEW;
     END IF;
     RAISE EXCEPTION '% is append-only (% refused)', TG_TABLE_NAME, TG_OP USING ERRCODE = 'insufficient_privilege';
   END $$`,
  `DO $$ BEGIN
     IF to_regclass('public.admin_actions') IS NOT NULL THEN
       CREATE OR REPLACE TRIGGER pj_admin_actions_append_only BEFORE UPDATE OR DELETE ON admin_actions
         FOR EACH ROW EXECUTE FUNCTION pj_append_only();
       CREATE OR REPLACE TRIGGER pj_admin_actions_no_truncate BEFORE TRUNCATE ON admin_actions
         FOR EACH STATEMENT EXECUTE FUNCTION pj_append_only();
     END IF;
     CREATE OR REPLACE TRIGGER pj_wallet_tx_append_only BEFORE UPDATE OR DELETE ON wallet_transactions
       FOR EACH ROW EXECUTE FUNCTION pj_append_only();
     CREATE OR REPLACE TRIGGER pj_wallet_tx_no_truncate BEFORE TRUNCATE ON wallet_transactions
       FOR EACH STATEMENT EXECUTE FUNCTION pj_append_only();
   END $$`,
  // Seasonal theme (lib/appTheme.ts): one row an admin switches. Starts as fireworks until
  // 31 March 2027 23:59 Harare time; after that nothing shows. An existing row is never touched.
  `CREATE TABLE IF NOT EXISTS app_theme (
     id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
     theme text NOT NULL DEFAULT 'none' CHECK (theme IN ('none', 'fireworks', 'christmas')),
     starts_at timestamptz NOT NULL DEFAULT now(),
     ends_at timestamptz,
     updated_at timestamptz NOT NULL DEFAULT now(),
     updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
     CHECK (ends_at IS NULL OR ends_at > starts_at)
   )`,
  `INSERT INTO app_theme (id, theme, starts_at, ends_at)
   SELECT 1, 'fireworks', now(), '2027-03-31 23:59:00+02'
   WHERE now() < '2027-03-31 23:59:00+02'
   ON CONFLICT (id) DO NOTHING`,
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
