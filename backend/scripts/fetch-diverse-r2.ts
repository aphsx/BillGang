import { config } from "dotenv";
import { join } from "path";
import {
  ListObjectsV2Command,
  S3Client,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { createWriteStream, mkdirSync, writeFileSync, existsSync } from "fs";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import { createHash } from "crypto";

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
        MaxKeys: 200,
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

async function download(
  key: string,
  outDir: string,
): Promise<{ file: string; size: number; hash: string } | null> {
  const base = key.replace(/[\\/]/g, "_");
  const file = join(outDir, base);
  if (existsSync(file)) {
    const { readFileSync } = await import("fs");
    const buf = readFileSync(file);
    return {
      file,
      size: buf.length,
      hash: createHash("sha1").update(buf).digest("hex").slice(0, 12),
    };
  }
  const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!res.Body) return null;
  await pipeline(res.Body as Readable, createWriteStream(file));
  const { readFileSync } = await import("fs");
  const buf = readFileSync(file);
  return {
    file,
    size: buf.length,
    hash: createHash("sha1").update(buf).digest("hex").slice(0, 12),
  };
}

async function main() {
  const receipts = await listPrefix("receipts/");
  const slips = await listPrefix("slips/");
  console.log(`R2 receipts=${receipts.length} slips=${slips.length}`);

  const outDir = join(
    process.env.USERPROFILE || "",
    ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/from-r2-diverse",
  );
  mkdirSync(outDir, { recursive: true });

  // Bucket by size bands to avoid near-duplicate reuploads of same photo.
  const bands = [
    [20_000, 80_000],
    [80_000, 150_000],
    [150_000, 250_000],
    [250_000, 400_000],
    [400_000, 600_000],
    [600_000, 5_000_000],
  ] as const;

  const pickedKeys: string[] = [];
  for (const [lo, hi] of bands) {
    const band = receipts
      .filter((r) => r.size >= lo && r.size < hi)
      .sort((a, b) => a.size - b.size);
    if (band.length === 0) continue;
    // pick first + middle of band
    pickedKeys.push(band[0]!.key);
    if (band.length > 2) pickedKeys.push(band[Math.floor(band.length / 2)]!.key);
  }

  // A couple payment slips too (may not be restaurant receipts).
  for (const s of slips.slice(0, 2)) pickedKeys.push(s.key);

  const seenHash = new Set<string>();
  const manifest: Array<{
    key: string;
    file: string;
    url: string;
    size: number;
    hash: string;
    kind: string;
  }> = [];

  for (const key of pickedKeys) {
    const got = await download(key, outDir);
    if (!got) continue;
    if (seenHash.has(got.hash)) {
      console.log("skip dup hash", key);
      continue;
    }
    seenHash.add(got.hash);
    manifest.push({
      key,
      file: got.file,
      url: `${publicUrl}/${key}`,
      size: got.size,
      hash: got.hash,
      kind: key.startsWith("slips/") ? "slip" : "receipt",
    });
    console.log("keep", got.hash, got.size, key);
  }

  writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log("unique files", manifest.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
