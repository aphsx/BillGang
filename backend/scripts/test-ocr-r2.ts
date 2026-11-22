/**
 * OCR-test downloaded R2 receipt images.
 * Score: item count, sum vs printed total (self-consistency).
 */
import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { config } from "dotenv";
import { parseReceiptText } from "../src/modules/utils/ocr";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const DIR =
  process.env.OCR_TEST_DIR ||
  join(
    process.env.USERPROFILE || "",
    ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/from-r2-diverse",
  );

const round2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const files = readdirSync(DIR)
    .filter((f) => /\.(jpe?g|png)$/i.test(f))
    .sort();

  console.log(`testing ${files.length} R2 receipts\n`);
  const rows: Array<Record<string, unknown>> = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    const buf = readFileSync(join(DIR, file));
    const mime = file.endsWith(".png") ? "image/png" : "image/jpeg";
    const t0 = Date.now();
    try {
      const parsed = await parseReceiptText("", buf.toString("base64"), mime);
      const ms = Date.now() - t0;
      const sum = round2(
        parsed.items.reduce((s, it) => s + it.unit_price * it.quantity, 0),
      );
      const total = parsed.total;
      const totalOk =
        total !== null && total !== undefined
          ? Math.abs(sum - Number(total)) <= 1
          : null;
      console.log(`=== ${file} (${ms}ms) ===`);
      console.log(
        `store=${parsed.store_name ?? "-"} date=${parsed.date ?? "-"} items=${parsed.items.length}`,
      );
      console.log(
        `sum=${sum} total=${total ?? "-"} match=${totalOk === null ? "n/a" : totalOk}`,
      );
      for (const it of parsed.items.slice(0, 20)) {
        console.log(
          `  ${it.quantity} x ${it.name} @ ${it.unit_price} => ${round2(it.unit_price * it.quantity)}`,
        );
      }
      if (parsed.items.length > 20) console.log(`  ... +${parsed.items.length - 20} more`);
      rows.push({
        file,
        items: parsed.items.length,
        sum,
        total,
        totalOk,
        store: parsed.store_name,
        ms,
      });
    } catch (err) {
      console.error(`=== ${file} ERROR ===`, (err as Error).message);
      rows.push({ file, error: (err as Error).message });
    }
    if (i < files.length - 1) await new Promise((r) => setTimeout(r, 18_000));
  }

  console.log("\n======== SUMMARY ========");
  for (const r of rows) {
    if (r.error) {
      console.log(`${r.file}: FAIL ${r.error}`);
      continue;
    }
    console.log(
      `${r.file}: items=${r.items} sum=${r.sum} total=${r.total ?? "-"} match=${r.totalOk ?? "n/a"} ${r.ms}ms`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
