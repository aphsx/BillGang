import { readFileSync } from "fs";
import { join } from "path";
import { config } from "dotenv";

config({ path: join(process.cwd(), "../.env"), quiet: true });

const img = readFileSync(
  join(
    process.env.USERPROFILE || "",
    ".cursor/projects/c-Users-aphis-Documents-GitHub-BillGang/assets/receipts/seb-lake.jpg",
  ),
);
const b64 = img.toString("base64");

const apiKey = process.env.OCR_API_KEY!;
const url = process.env.OCR_BASE_URL || "https://api.groq.com/openai/v1/chat/completions";
const model = process.env.OCR_MODEL || "qwen/qwen3.8-27b";

const prompt = `You are a careful OCR engine for Thai thermal receipts.
PRIORITY: every digit must be exact. Names may be approximate.
Read the IMAGE glyphs only. Output plain text lines in reading order.
Format each item row EXACTLY as: <qty>|<name>|<line_amount>
- qty = left number (integer)
- line_amount = RIGHTMOST money on that row (keep decimals like 178.00)
- Do NOT convert line_amount into unit price
Include store, phone, date, time, every item row, จำนวน, รวม, ยอดสุทธิ.
STOP immediately after ยอดสุทธิ / PromptPay / QR. Do not continue past that.
Never invent dishes or amounts. Never repeat the same line. At most 40 lines.
No JSON. No commentary. If a word is unreadable write [อ่านไม่ชัด].`;

async function main() {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_completion_tokens: 800,
        reasoning_effort: "default",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              {
                type: "image_url",
                image_url: { url: `data:image/jpeg;base64,${b64}` },
              },
            ],
          },
        ],
      }),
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
    const body = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    console.log(body.choices?.[0]?.message?.content ?? "(empty)");
    return;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
