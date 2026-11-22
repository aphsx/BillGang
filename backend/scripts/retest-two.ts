import { readFileSync } from "fs";
import { join } from "path";
import { config } from "dotenv";
import { parseReceiptText } from "../src/modules/utils/ocr";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const DIR = join(
  process.env.USERPROFILE || "",
  ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/from-r2-diverse",
);

const cases = [
  {
    file: "receipts_1792735672338_5nl1mcbyecf.jpg",
    expectTotal: 572,
    label: "CJ MORE promo",
  },
  {
    file: "receipts_1788143402404_741khijkdw8.jpg",
    expectTotal: 268,
    label: "OM SWEETS + tax",
  },
];

const round2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  for (const c of cases) {
    const buf = readFileSync(join(DIR, c.file));
    const t0 = Date.now();
    const parsed = await parseReceiptText("", buf.toString("base64"), "image/jpeg");
    const ms = Date.now() - t0;
    const sum = round2(
      parsed.items.reduce((s, i) => s + i.unit_price * i.quantity, 0),
    );
    console.log(`\n=== ${c.label} (${ms}ms) ===`);
    console.log(
      `store=${parsed.store_name} items=${parsed.items.length} sum=${sum} total=${parsed.total} subtotal=${parsed.subtotal}`,
    );
    console.log(
      `expectTotal=${c.expectTotal} totalOk=${Math.abs(sum - c.expectTotal) <= 0.05 || Math.abs(Number(parsed.total) - c.expectTotal) <= 0.05} sumOk=${Math.abs(sum - c.expectTotal) <= 0.05}`,
    );
    for (const it of parsed.items) {
      console.log(
        `  ${it.quantity} x ${it.name} @ ${it.unit_price} => ${round2(it.unit_price * it.quantity)}`,
      );
    }
    await new Promise((r) => setTimeout(r, 18_000));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
