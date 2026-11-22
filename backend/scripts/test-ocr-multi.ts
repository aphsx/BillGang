/**
 * Run OCR+AI pipeline on multiple receipts; score PRICE accuracy first.
 */
import { readFileSync, copyFileSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";
import { parseReceiptText } from "../src/modules/utils/ocr";

const scriptDir = dirname(fileURLToPath(import.meta.url));
config({ path: join(scriptDir, "../../.env"), quiet: true });

const ASSETS = join(
  process.env.USERPROFILE || "",
  ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets",
);
const RECEIPTS = join(ASSETS, "receipts");
const SEB_SRC = join(ASSETS, "image-e97617c4-1699-4d88-b264-486a58e2fb37.jpg");
const SEB_DST = join(RECEIPTS, "seb-lake.jpg");

if (existsSync(SEB_SRC)) copyFileSync(SEB_SRC, SEB_DST);

type GtLine = { qty: number; name: string; lineTotal: number };
type Gt = {
  store?: string;
  date?: string;
  total: number;
  lines: GtLine[];
  path?: string;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

async function runOne(file: string, gt: Gt) {
  const path = join(RECEIPTS, file);
  if (!existsSync(path)) {
    console.log(`\n=== ${file} MISSING ===`);
    return null;
  }
  const buf = readFileSync(path);
  const b64 = buf.toString("base64");
  const mime = file.endsWith(".png") ? "image/png" : "image/jpeg";
  const t0 = Date.now();
  const parsed = await parseReceiptText("", b64, mime);
  const ms = Date.now() - t0;

  const gotSum = round2(
    parsed.items.reduce((s, i) => s + i.unit_price * i.quantity, 0),
  );
  const gotLineTotals = parsed.items.map((i) =>
    round2(i.unit_price * i.quantity),
  );
  const expectLines = gt.lines.map((l) => l.lineTotal);
  const expectSum = round2(gt.total);

  // Multiset compare of line totals (order-insensitive for price check)
  const bag = (nums: number[]) => {
    const m = new Map<number, number>();
    for (const n of nums) m.set(n, (m.get(n) ?? 0) + 1);
    return m;
  };
  const expBag = bag(expectLines);
  const gotBag = bag(gotLineTotals);
  let matchedPrices = 0;
  for (const [price, count] of expBag) {
    matchedPrices += Math.min(count, gotBag.get(price) ?? 0);
  }
  const priceRecall = matchedPrices / Math.max(1, expectLines.length);
  const totalOk = Math.abs(gotSum - expectSum) <= 0.05;
  const countOk = parsed.items.length === gt.lines.length;

  console.log(`\n=== ${file} (${ms}ms) ===`);
  console.log(
    `store: ${parsed.store_name ?? "-"} | date: ${parsed.date ?? "-"} | items: ${parsed.items.length}/${gt.lines.length}`,
  );
  console.log(
    `sum: got=${gotSum} expect=${expectSum} totalOk=${totalOk} priceRecall=${(priceRecall * 100).toFixed(0)}%`,
  );
  for (const it of parsed.items) {
    const lt = round2(it.unit_price * it.quantity);
    console.log(
      `  ${it.quantity} x ${it.name} @ ${it.unit_price} => ${lt}`,
    );
  }

  return {
    file,
    totalOk,
    priceRecall,
    countOk,
    gotSum,
    expectSum,
    itemCount: parsed.items.length,
    expectCount: gt.lines.length,
    ms,
  };
}

async function main() {
  const gtAll = JSON.parse(
    readFileSync(join(RECEIPTS, "ground-truth.json"), "utf8"),
  ) as Record<string, Gt>;

  const results = [];
  const entries = Object.entries(gtAll);
  for (let i = 0; i < entries.length; i++) {
    const [file, gt] = entries[i]!;
    try {
      results.push(await runOne(file, gt));
    } catch (err) {
      console.error(`\n=== ${file} ERROR ===`);
      console.error((err as Error).message);
      results.push({ file, error: (err as Error).message });
    }
    if (i < entries.length - 1) {
      await new Promise((r) => setTimeout(r, 18_000));
    }
  }

  console.log("\n======== SUMMARY ========");
  for (const r of results) {
    if (!r || "error" in r) {
      console.log(
        `${(r as { file: string })?.file}: FAIL ${(r as { error?: string })?.error ?? "missing"}`,
      );
      continue;
    }
    const flag = r.totalOk ? "PASS-total" : "FAIL-total";
    console.log(
      `${r.file}: ${flag} priceRecall=${(r.priceRecall * 100).toFixed(0)}% items=${r.itemCount}/${r.expectCount} ${r.ms}ms`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
