import { config } from "dotenv";
import { join } from "path";
import {
  ListObjectsV2Command,
  S3Client,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { createWriteStream, mkdirSync, writeFileSync } from "fs";
import { pipeline } from "stream/promises";
import { Readable } from "stream";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const accountId = process.env.R2_ACCOUNT_ID!;
const bucket = process.env.R2_BUCKET_NAME ?? "billgang";
const publicUrl = (process.env.R2_PUBLIC_URL ?? "").replace(/\/$/, "");

const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  },
});

async function listPrefix(prefix: string) {
  const out: Array<{ key: string; size: number; url: string }> = [];
  let token: string | undefined;
  do {
    const res = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
        MaxKeys: 100,
      }),
    );
    for (const obj of res.Contents ?? []) {
      if (!obj.Key || !obj.Size) continue;
      if (!/\.(jpe?g|png|webp)$/i.test(obj.Key)) continue;
      out.push({
        key: obj.Key,
        size: obj.Size,
        url: `${publicUrl}/${obj.Key}`,
      });
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return out;
}

async function main() {
  const receipts = await listPrefix("receipts/");
  const slips = await listPrefix("slips/");
  console.log(`receipts=${receipts.length} slips=${slips.length}`);
  for (const r of [...receipts, ...slips].slice(0, 30)) {
    console.log(`${r.size}\t${r.key}`);
  }

  const outDir = join(
    process.env.USERPROFILE || "",
    ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/from-r2",
  );
  mkdirSync(outDir, { recursive: true });

  // Prefer receipts (bill OCR); fall back to slips. Cap at 6 for OCR quota.
  const pick = (receipts.length > 0 ? receipts : slips)
    .sort((a, b) => b.size - a.size)
    .slice(0, 6);

  const manifest: Array<{ key: string; file: string; url: string; size: number }> =
    [];

  for (const item of pick) {
    const base = item.key.replace(/[\\/]/g, "_");
    const file = join(outDir, base);
    const res = await s3.send(
      new GetObjectCommand({ Bucket: bucket, Key: item.key }),
    );
    if (!res.Body) continue;
    await pipeline(res.Body as Readable, createWriteStream(file));
    manifest.push({ key: item.key, file, url: item.url, size: item.size });
    console.log("downloaded", item.key, "->", base);
  }

  writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log("manifest", manifest.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
