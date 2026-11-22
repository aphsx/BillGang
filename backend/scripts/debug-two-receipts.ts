import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { config } from "dotenv";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const DIR = join(
  process.env.USERPROFILE || "",
  ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/from-r2-diverse",
);

const files = [
  "receipts_1792735672338_5nl1mcbyecf.jpg", // promo long
  "receipts_1788143402404_741khijkdw8.jpg", // DM SWEETS
];

const apiKey = process.env.OCR_API_KEY!;
const url = process.env.OCR_BASE_URL || "https://api.groq.com/openai/v1/chat/completions";
const model = process.env.OCR_MODEL || "qwen/qwen3.8-27b";
const aiKey = process.env.AI_API_KEY || apiKey;
const aiUrl = process.env.AI_BASE_URL || url;
const aiModel = process.env.AI_MODEL || "openai/gpt-oss-20b";

const TRANSCRIBE = `You are a careful OCR engine for Thai thermal receipts.
PRIORITY: every digit must be exact. Names may be approximate.
Read the IMAGE glyphs only. Output plain text lines in reading order.
Format each item row EXACTLY as: <qty>|<name>|<line_amount>
- qty = left number (integer)
- line_amount = RIGHTMOST money on that row (keep decimals like 178.00)
- Do NOT convert line_amount into unit price
Include store, phone, date, time, every item row, จำนวน, รวม, ยอดสุทธิ.
Include discount/promo rows with NEGATIVE amounts when printed as minus.
STOP immediately after ยอดสุทธิ / PromptPay / QR. Do not continue past that.
Never invent dishes or amounts. Never repeat the same line. At most 50 lines.
No JSON. No commentary. If a word is unreadable write [อ่านไม่ชัด].`;

async function fetchWithRetry(endpoint: string, body: unknown, key: string) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
    });
    if (res.status === 429) {
      const t = await res.text();
      const m = t.match(/try again in ([\d.]+)s/i);
      const wait = m ? Math.ceil(parseFloat(m[1]) * 1000) + 500 : 2000 * attempt;
      console.warn("429 wait", wait);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    return res.json() as Promise<{
      choices?: Array<{ message?: { content?: string } }>;
    }>;
  }
  throw new Error("rate limit exhausted");
}

async function main() {
  for (const file of files) {
    console.log(`\n######## ${file} ########`);
    const buf = readFileSync(join(DIR, file));
    const b64 = buf.toString("base64");

    const ocrBody = await fetchWithRetry(
      url,
      {
        model,
        temperature: 0,
        max_completion_tokens: 1000,
        reasoning_effort: "default",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: TRANSCRIBE },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${b64}` },
              },
            ],
          },
        ],
      },
      apiKey,
    );
    const transcript = ocrBody.choices?.[0]?.message?.content ?? "";
    console.log("--- STAGE1 OCR ---");
    console.log(transcript);
    writeFileSync(join(DIR, file + ".ocr.txt"), transcript);

    await new Promise((r) => setTimeout(r, 2000));

    const aiBody = await fetchWithRetry(
      aiUrl,
      {
        model: aiModel,
        temperature: 0,
        max_completion_tokens: 1800,
        messages: [
          {
            role: "user",
            content: `Parse this Thai receipt OCR into JSON only:
{"store_name":"","date":"","items":[{"name":"","quantity":1,"line_total":0}],"subtotal":0,"total":0}
Rules: copy EVERY item including discounts (negative). line_total = rightmost amount. sum(line_total)==total.
OCR:
"""
${transcript}
"""`,
          },
        ],
      },
      aiKey,
    );
    const aiText = aiBody.choices?.[0]?.message?.content ?? "";
    console.log("--- STAGE2 AI ---");
    console.log(aiText);
    writeFileSync(join(DIR, file + ".ai.txt"), aiText);

    await new Promise((r) => setTimeout(r, 15_000));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
