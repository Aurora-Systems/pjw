// Firebase (FCM) push: one row per phone token. Also applied on every deploy by build-migrate.mjs.
// Run: node --env-file=.env.local scripts/migrate-push-devices.mjs
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);

await sql`
  CREATE TABLE IF NOT EXISTS push_devices (
    token text PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform text NOT NULL DEFAULT 'android',
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now()
  )
`;
await sql`CREATE INDEX IF NOT EXISTS idx_push_devices_user ON push_devices(user_id)`;
console.log("ok: push_devices");
console.log("DONE");
