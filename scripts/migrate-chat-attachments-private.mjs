// Moves existing chat attachments off the public CDN into the private bucket (R2_PRIVATE_BUCKET),
// so old files get the same protection as new ones. Safe by default: a DRY RUN that only lists
// what it would move. Add --apply to do it. Per file: copy to the private bucket, point the
// message at the private copy, and only then delete the public object.
// Run:  node --env-file=.env.local scripts/migrate-chat-attachments-private.mjs [--apply]
import { neon } from "@neondatabase/serverless";
import { S3Client, CopyObjectCommand, DeleteObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

const apply = process.argv.includes("--apply");
const need = ["DATABASE_URL", "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_BASE_URL", "R2_PRIVATE_BUCKET"];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error("Missing env:", missing.join(", "));
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
});
const base = process.env.R2_PUBLIC_BASE_URL.replace(/\/+$/, "") + "/";
const pub = process.env.R2_BUCKET;
const priv = process.env.R2_PRIVATE_BUCKET;

const rows = await sql`
  SELECT id, sender_id, attachment_url FROM messages
  WHERE attachment_url LIKE ${base + "%"}
  ORDER BY created_at
`;
console.log(`${rows.length} chat attachment(s) on the public CDN.${apply ? "" : " DRY RUN (add --apply to move them)."}`);

let moved = 0;
for (const r of rows) {
  const srcKey = r.attachment_url.slice(base.length);
  const file = srcKey.split("/").pop();
  if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/i.test(file)) {
    console.log("skip (unexpected name):", r.id);
    continue;
  }
  const dstKey = `private/chat/${String(r.sender_id).replace(/[^a-z0-9-]/gi, "")}/${file}`;
  if (!apply) {
    console.log(`would move message ${r.id}`);
    continue;
  }
  try {
    await s3.send(new CopyObjectCommand({ Bucket: priv, Key: dstKey, CopySource: `${pub}/${srcKey}` }));
    await s3.send(new HeadObjectCommand({ Bucket: priv, Key: dstKey })); // the copy is really there
    await sql`UPDATE messages SET attachment_url = ${"r2p:" + dstKey} WHERE id = ${r.id} AND attachment_url = ${r.attachment_url}`;
    await s3.send(new DeleteObjectCommand({ Bucket: pub, Key: srcKey }));
    moved++;
  } catch (e) {
    console.error(`failed for message ${r.id}:`, e instanceof Error ? e.message : e);
  }
}
console.log(apply ? `DONE: moved ${moved} of ${rows.length}.` : "DRY RUN finished.");
