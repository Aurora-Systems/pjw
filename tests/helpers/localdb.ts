import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

/**
 * A real Postgres, in memory, for security tests: the production schema (scripts/schema.sql plus
 * every migration script) with no network and no real data. Use it with:
 *
 *   vi.mock("@neondatabase/serverless", async () => (await import("./helpers/localdb")).neonMock());
 *
 * so lib/db.ts and the migration scripts both talk to it instead of Neon. Each statement is its own
 * transaction, as with Neon over HTTP, so routes that interleave are tested as they really behave.
 */
export const pg = new PGlite();

const prepare = (v: unknown): unknown => {
  if (v === undefined) return null;
  if (typeof v === "number") return String(v); // Neon sends every parameter as text
  if (Array.isArray(v)) return v.map(prepare);
  return v;
};

async function run(text: string, params: unknown[] = []) {
  // Several statements at once are only possible without parameters.
  if (params.length === 0) {
    const all = await pg.exec(text);
    return (all[all.length - 1]?.rows ?? []) as Record<string, unknown>[];
  }
  return (await pg.query(text, params.map(prepare))).rows as Record<string, unknown>[];
}

export function neonMock() {
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) =>
    run(strings.reduce((out, s, i) => out + s + (i < values.length ? `$${i + 1}` : ""), ""), values);
  const client = Object.assign(sql, {
    query: (text: string, params?: unknown[]) => run(text, params),
    transaction: (qs: Promise<unknown>[]) => Promise.all(qs),
  });
  return { neon: () => client, neonConfig: {} };
}

/** Load the schema, then every migration in the repo, the deploy-time one last. */
export async function buildSchema(): Promise<void> {
  const root = process.cwd();
  // psql-only lines (\connect, \restrict) and settings this Postgres version doesn't know.
  const schema = readFileSync(join(root, "scripts/schema.sql"), "utf8")
    .split("\n")
    .filter((l) => !/^\\|transaction_timeout|^CREATE SCHEMA public/.test(l))
    .join("\n");
  await pg.exec(schema);
  await pg.exec("SET search_path TO public");
  const skip = new Set(["migrate.mjs", "migrate-uploads-to-r2.mjs", "migrate-chat-attachments-private.mjs"]); // needs real storage / runs schema.sql itself
  const later = readdirSync(join(root, "scripts")).filter((f) => /^migrate-.*\.mjs$/.test(f) && !skip.has(f));
  // They have no numbering, so a script that needs another one's column is retried after it.
  let left = later;
  for (let pass = 0; pass < 4 && left.length; pass++) {
    const failed: string[] = [];
    for (const f of left) {
      try {
        await import(/* @vite-ignore */ `../../scripts/${f}?pass=${pass}`);
      } catch (e) {
        failed.push(f);
        if (pass === 3) throw new Error(`${f}: ${(e as Error).message}`);
      }
    }
    left = failed;
  }
  await import("../../scripts/build-migrate.mjs" as string);
}
