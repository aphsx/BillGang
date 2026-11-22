import { readFileSync } from "fs";
import { join } from "path";
import { config } from "dotenv";
import { parseReceiptText } from "../src/modules/utils/ocr";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const DIR = join(
  process.env.USERPROFILE || "",
  ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/from-r2-diverse",
);
const transcript = readFileSync(
  join(DIR, "receipts_1792735672338_5nl1mcbyecf.jpg.ocr.txt"),
  "utf8",
);

async function main() {
  console.log("transcript lines", transcript.split(/\n/).filter(Boolean).length);
  const parsed = await parseReceiptText(transcript);
  const sum =
    Math.round(
      parsed.items.reduce((s, i) => s + i.unit_price * i.quantity, 0) * 100,
    ) / 100;
  console.log(
    `items=${parsed.items.length} sum=${sum} total=${parsed.total} subtotal=${parsed.subtotal}`,
  );
  for (const it of parsed.items) {
    console.log(
      `  ${it.quantity} x ${it.name} @ ${it.unit_price} => ${Math.round(it.unit_price * it.quantity * 100) / 100}`,
    );
  }
  console.log("sumOk", Math.abs(sum - 572) <= 0.05);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
