import { readFileSync, copyFileSync, existsSync } from "fs";
import { join } from "path";
import { config } from "dotenv";
import { parseReceiptText } from "../src/modules/utils/ocr";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const ASSETS = join(
  process.env.USERPROFILE || "",
  ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets",
);
const RECEIPTS = join(ASSETS, "receipts");
const SEB_SRC = join(ASSETS, "image-e97617c4-1699-4d88-b264-486a58e2fb37.jpg");
if (existsSync(SEB_SRC)) copyFileSync(SEB_SRC, join(RECEIPTS, "seb-lake.jpg"));

const gtAll = JSON.parse(
  readFileSync(join(RECEIPTS, "ground-truth.json"), "utf8"),
) as Record<
  string,
  { total: number; lines: Array<{ lineTotal: number; qty: number; name: string }> }
>;

const round2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  for (const file of ["synth-night.jpg", "seb-lake.jpg"]) {
    const gt = gtAll[file]!;
    const buf = readFileSync(join(RECEIPTS, file));
    const t0 = Date.now();
    const parsed = await parseReceiptText("", buf.toString("base64"), "image/jpeg");
    const ms = Date.now() - t0;
    const gotSum = round2(
      parsed.items.reduce((s, i) => s + i.unit_price * i.quantity, 0),
    );
    const gotLineTotals = parsed.items.map((i) =>
      round2(i.unit_price * i.quantity),
    );
    const expectLines = gt.lines.map((l) => l.lineTotal);
    const bag = (nums: number[]) => {
      const m = new Map<number, number>();
      for (const n of nums) m.set(n, (m.get(n) ?? 0) + 1);
      return m;
    };
    const expBag = bag(expectLines);
    const gotBag = bag(gotLineTotals);
    let matched = 0;
    for (const [p, c] of expBag) matched += Math.min(c, gotBag.get(p) ?? 0);
    const priceRecall = matched / Math.max(1, expectLines.length);
    const totalOk = Math.abs(gotSum - gt.total) <= 0.05;
    console.log(`\n=== ${file} (${ms}ms) ===`);
    console.log(
      `store=${parsed.store_name} items=${parsed.items.length}/${gt.lines.length}`,
    );
    console.log(
      `sum=${gotSum} expect=${gt.total} totalOk=${totalOk} priceRecall=${Math.round(priceRecall * 100)}%`,
    );
    for (const it of parsed.items) {
      console.log(
        `  ${it.quantity} x ${it.name} @ ${it.unit_price} => ${round2(it.unit_price * it.quantity)}`,
      );
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
