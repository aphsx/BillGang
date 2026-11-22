/**
 * Generate clean synthetic Thai thermal-style receipt JPEGs for OCR tests.
 */
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";

const OUT =
  process.env.RECEIPT_OUT ||
  join(
    process.env.USERPROFILE || "",
    ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts",
  );

mkdirSync(OUT, { recursive: true });

type Line = { qty: number; name: string; lineTotal: number };

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function renderReceipt(
  file: string,
  store: string,
  date: string,
  lines: Line[],
  extras: string[] = [],
) {
  const width = 420;
  const rowH = 28;
  const headerH = 140;
  const height = headerH + lines.length * rowH + 120 + extras.length * 22;
  const total = lines.reduce((s, l) => s + l.lineTotal, 0);
  const qtySum = lines.reduce((s, l) => s + l.qty, 0);

  const itemRows = lines
    .map((l, i) => {
      const y = headerH + i * rowH;
      return `
        <text x="24" y="${y}" font-size="16">${l.qty}</text>
        <text x="52" y="${y}" font-size="15">${escapeXml(l.name)}</text>
        <text x="390" y="${y}" font-size="16" text-anchor="end">${l.lineTotal.toFixed(2)}</text>`;
    })
    .join("\n");

  const extraRows = extras
    .map((t, i) => {
      const y = headerH + lines.length * rowH + 20 + i * 22;
      return `<text x="24" y="${y}" font-size="13">${escapeXml(t)}</text>`;
    })
    .join("\n");

  const footerY = headerH + lines.length * rowH + 20 + extras.length * 22 + 10;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <rect width="100%" height="100%" fill="#fffef8"/>
  <text x="210" y="36" text-anchor="middle" font-size="20" font-weight="700"
        font-family="Tahoma, Leelawadee UI, sans-serif">${escapeXml(store)}</text>
  <text x="210" y="60" text-anchor="middle" font-size="13"
        font-family="Tahoma, Leelawadee UI, sans-serif">ใบแจ้งหนี้</text>
  <text x="24" y="90" font-size="13" font-family="Tahoma, Leelawadee UI, sans-serif">วันที่ : ${escapeXml(date)}</text>
  <text x="24" y="112" font-size="13" font-family="Tahoma, Leelawadee UI, sans-serif">--------------------------------</text>
  <g font-family="Tahoma, Leelawadee UI, sans-serif">${itemRows}</g>
  ${extraRows}
  <text x="24" y="${footerY}" font-size="14" font-family="Tahoma, Leelawadee UI, sans-serif">จำนวน : ${qtySum}</text>
  <text x="24" y="${footerY + 26}" font-size="16" font-weight="700"
        font-family="Tahoma, Leelawadee UI, sans-serif">รวม</text>
  <text x="390" y="${footerY + 26}" font-size="16" font-weight="700" text-anchor="end"
        font-family="Tahoma, Leelawadee UI, sans-serif">${total.toFixed(2)}</text>
  <text x="24" y="${footerY + 52}" font-size="16" font-weight="700"
        font-family="Tahoma, Leelawadee UI, sans-serif">ยอดสุทธิ</text>
  <text x="390" y="${footerY + 52}" font-size="16" font-weight="700" text-anchor="end"
        font-family="Tahoma, Leelawadee UI, sans-serif">${total.toFixed(2)}</text>
</svg>`;

  const path = join(OUT, file);
  await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(path);
  console.log("wrote", path, "total=", total);
  return { path, store, date, lines, total };
}

async function main() {
  const cafe = await renderReceipt(
    "synth-cafe.jpg",
    "Good Day Cafe",
    "12/11/2026",
    [
      { qty: 1, name: "ลาเต้", lineTotal: 120 },
      { qty: 2, name: "เอสเปรสโซ่", lineTotal: 160 },
      { qty: 1, name: "ครัวซองต์", lineTotal: 65 },
    ],
  );

  const grill = await renderReceipt(
    "synth-grill.jpg",
    "ร้านย่างเนย",
    "20/11/2026",
    [
      { qty: 1, name: "ข้าวผัดกุ้ง", lineTotal: 89 },
      { qty: 2, name: "น้ำเปล่า", lineTotal: 40 },
      { qty: 1, name: "ต้มยำกุ้ง", lineTotal: 159 },
      { qty: 3, name: "สิงห์", lineTotal: 270 },
      { qty: 1, name: "ส้มตำไทย", lineTotal: 69 },
      { qty: 1, name: "ไก่ทอด", lineTotal: 99 },
      { qty: 2, name: "เป๊ปซี่", lineTotal: 70 },
      { qty: 1, name: "ข้าวเหนียว", lineTotal: 20 },
    ],
  );

  const night = await renderReceipt(
    "synth-night.jpg",
    "NIGHT MARKET 77",
    "01/10/2026",
    [
      { qty: 1, name: "Pad Thai", lineTotal: 100 },
      { qty: 1, name: "Tom Yum", lineTotal: 200 },
      { qty: 2, name: "Beer", lineTotal: 160 },
      { qty: 1, name: "Salad", lineTotal: 90 },
      { qty: 1, name: "ส่วนลด", lineTotal: -40 },
    ],
    ["VAT 7% included"],
  );

  writeFileSync(
    join(OUT, "ground-truth.json"),
    JSON.stringify(
      {
        "synth-cafe.jpg": cafe,
        "synth-grill.jpg": grill,
        "synth-night.jpg": night,
        "seb-lake.jpg": {
          store: "SEB LAKE ทะเลรังสิต",
          date: "2026-11-18",
          total: 1609,
          lines: [
            { qty: 2, name: "เฟรนช์ฟรายส์", lineTotal: 178 },
            { qty: 1, name: "ข้าวไข่เจียว", lineTotal: 59 },
            { qty: 1, name: "ข้าวผัดหมู", lineTotal: 89 },
            { qty: 1, name: "นักเก็ตไก่", lineTotal: 89 },
            { qty: 3, name: "เอสโคล่า", lineTotal: 90 },
            { qty: 1, name: "ข้าวผัดทะเล", lineTotal: 109 },
            { qty: 2, name: "น้ำเปล่า", lineTotal: 40 },
            { qty: 1, name: "น้ำแข็ง", lineTotal: 50 },
            { qty: 1, name: "โปรสุดคุ้ม! สิงห์ 5 ขวด", lineTotal: 479 },
            { qty: 1, name: "ส้มตำปลาร้า", lineTotal: 69 },
            { qty: 1, name: "ยำมาม่า", lineTotal: 89 },
            { qty: 1, name: "ปีกไก่ทอด", lineTotal: 89 },
            { qty: 1, name: "ส้มตำปลาร้า", lineTotal: 69 },
            { qty: 2, name: "แป๊ปซี่ (เล็ก)", lineTotal: 60 },
            { qty: 1, name: "น้ำแข็ง", lineTotal: 50 },
          ],
        },
      },
      null,
      2,
    ),
  );

  console.log("ground-truth.json ready");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
