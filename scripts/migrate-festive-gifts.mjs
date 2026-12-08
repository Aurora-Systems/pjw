// The Christmas present: one per service provider per season, each adding free (commission-free) jobs (lib/festiveGift.ts).
// Run: node --env-file=.env.local scripts/migrate-festive-gifts.mjs
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);

await sql`
  CREATE TABLE IF NOT EXISTS festive_gifts (
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    season text NOT NULL,
    free_wins int NOT NULL DEFAULT 1 CHECK (free_wins BETWEEN 0 AND 5),
    opened_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, season)
  )
`;
console.log("ok: festive_gifts");
console.log("DONE");
