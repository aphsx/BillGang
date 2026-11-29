import { readFileSync } from "fs";
import { join } from "path";
import { config } from "dotenv";
import { parseReceiptText } from "../src/modules/utils/ocr";

config({ path: join(process.cwd(), "../.env"), quiet: true });
config({ path: join(process.cwd(), ".env"), quiet: true });

const imagePath =
  process.argv[2] ||
  join(
    process.env.USERPROFILE || "",
    ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/image-98554acf-d8d4-4188-80f0-c28912119bcc.jpg",
  );

const expectedTotal = 1609;
const expectedItems = [
  { qty: 2, name: "เฟรนช์ฟรายส์", amount: 178 },
  { qty: 1, name: "ข้าวไข่เจียว", amount: 59 },
  { qty: 1, name: "ข้าวผัดหมู", amount: 89 },
  { qty: 1, name: "นักเก็ตไก่", amount: 89 },
  { qty: 3, name: "เอสโคล่า", amount: 90 },
  { qty: 1, name: "ข้าวผัดทะเล", amount: 109 },
  { qty: 2, name: "น้ำเปล่า", amount: 40 },
  { qty: 1, name: "น้ำแข็ง", amount: 50 },
  { qty: 1, name: "โปรสุดคุ้ม", amount: 479 },
  { qty: 1, name: "ส้มตำปลาร้า", amount: 69 },
  { qty: 1, name: "ยำมาม่า", amount: 89 },
  { qty: 1, name: "ปีกไก่ทอด", amount: 89 },
  { qty: 1, name: "ส้มตำปลาร้า", amount: 69 },
  { qty: 2, name: "แป๊ปซี่", amount: 60 },
  { qty: 1, name: "น้ำแข็ง", amount: 50 },
];

async function main() {
  const buf = readFileSync(imagePath);
  const b64 = buf.toString("base64");
  const mime = imagePath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";

  console.log("image:", imagePath);
  console.log("OCR_BASE_URL:", process.env.OCR_BASE_URL);
  console.log("AI_MODEL:", process.env.AI_MODEL);

  const result = await parseReceiptText("", b64, mime);

  const lineSum = result.items.reduce(
    (s, it) => s + it.quantity * it.unit_price,
    0,
  );

  console.log("\n--- RESULT ---");
  console.log(JSON.stringify(result, null, 2));
  console.log("\nitem count:", result.items.length, "(expected ~15)");
  console.log("line sum:", lineSum.toFixed(2), "(expected 1609.00)");
  console.log("parsed total:", result.total);
  console.log("store:", result.store_name);
  console.log("date:", result.date);

  const amountOk = Math.abs(lineSum - expectedTotal) <= 1;
  const countOk = result.items.length >= 14;
  console.log("\nPASS amount:", amountOk);
  console.log("PASS count:", countOk);
  if (!amountOk || !countOk) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
