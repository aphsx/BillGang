import { config } from "dotenv";

config({ path: ".env", quiet: true });
config({ path: "../.env", quiet: true });
config({ path: "backend/.env", quiet: true });

const DEFAULT_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

/**
 * Free-tier Gemini OCR cascade.
 * Flash-Lite first (stable + 500 RPD); smarter models as overflow when busy/quota.
 */
const DEFAULT_GEMINI_OCR_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];

const isGeminiEndpoint = (url: string) =>
  /generativelanguage\.googleapis\.com/i.test(url);

/** Stage 1 — vision OCR (image → plain text). */
const ocrApiKey = () => process.env.OCR_API_KEY || "";
const ocrBaseUrl = () => process.env.OCR_BASE_URL || DEFAULT_CHAT_URL;
const ocrModel = () => process.env.OCR_MODEL || "qwen/qwen3.8-27b";

/** Comma-separated fallback list. When one model's daily quota hits 429, try next. */
const ocrModels = (): string[] => {
  const fromEnv = process.env.OCR_MODELS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (fromEnv?.length) return fromEnv;
  if (isGeminiEndpoint(ocrBaseUrl())) return DEFAULT_GEMINI_OCR_MODELS;
  return [ocrModel()];
};

/** Stage 2 — text AI (OCR text → JSON). Falls back to OCR_* if unset. */
const aiApiKey = () => process.env.AI_API_KEY || process.env.OCR_API_KEY || "";
const aiBaseUrl = () =>
  process.env.AI_BASE_URL || process.env.OCR_BASE_URL || DEFAULT_CHAT_URL;
const aiModel = () => process.env.AI_MODEL || "openai/gpt-oss-20b";

const aiModels = (): string[] => {
  const fromEnv = process.env.AI_MODELS?.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (fromEnv?.length) return fromEnv;
  if (isGeminiEndpoint(aiBaseUrl())) {
    const primary = aiModel();
    const cascade = DEFAULT_GEMINI_OCR_MODELS.filter((m) => m !== primary);
    return [primary, ...cascade];
  }
  return [aiModel()];
};

/** Retry next model on daily quota OR temporary provider outage. */
const shouldFallbackModel = (status: number, body: string) =>
  status === 429 ||
  status === 503 ||
  /RESOURCE_EXHAUSTED|quota|rate.?limit|UNAVAILABLE|high demand/i.test(body);

export type ParsedItem = {
  name: string;
  quantity: number;
  unit_price: number;
};

export type ParsedReceipt = {
  items: ParsedItem[];
  store_name: string | null;
  date: string | null;
  vat_pct: number | null;
  service_charge_pct: number | null;
  subtotal: number | null;
  total: number | null;
};

type RawParsedItem = Partial<ParsedItem> & {
  [key: string]: unknown;
  item?: string;
  item_name?: string;
  menu?: string;
  description?: string;
  qty?: number | string;
  count?: number | string;
  unitPrice?: number | string;
  lineTotal?: number | string;
  price?: number | string;
  amount?: number | string;
  total?: number | string;
  line_total?: number | string;
};

type ParsedItemsResponse = {
  items?: RawParsedItem[];
  line_items?: RawParsedItem[];
  receipt_items?: RawParsedItem[];
  store_name?: unknown;
  store?: unknown;
  merchant_name?: unknown;
  date?: unknown;
  vat_pct?: unknown;
  vat?: unknown;
  service_charge_pct?: unknown;
  service_charge?: unknown;
  subtotal?: unknown;
  total?: unknown;
};

type NestedParsedItemsResponse = ParsedItemsResponse & {
  data?: ParsedItemsResponse;
  receipt?: ParsedItemsResponse;
};

type ChatCompletionResponse = {
  choices?: Array<{ message?: { content?: string } }>;
};

const OCR_TIMEOUT_MS = 45_000;

async function providerFetch(input: string, init: RequestInit) {
  const maxAttempts = 4;
  let lastRes: Response | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), OCR_TIMEOUT_MS);
    try {
      const res = await fetch(input, { ...init, signal: controller.signal });
      if (res.status !== 429 || attempt === maxAttempts) return res;
      lastRes = res;
      const errText = await res.text();
      const waitMatch = errText.match(/try again in ([\d.]+)s/i);
      const waitMs = waitMatch
        ? Math.ceil(parseFloat(waitMatch[1]) * 1000) + 500
        : 2000 * attempt;
      console.warn(`[ocr] 429 rate limit, retry ${attempt}/${maxAttempts} in ${waitMs}ms`);
      await new Promise((r) => setTimeout(r, waitMs));
    } catch (error) {
      if (controller.signal.aborted) {
        throw new Error("OCR provider timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
  return lastRes!;
}

// ── Prompts ───────────────────────────────────────────────────────────────────
/**
 * Stage 1: vision → plain text only.
 * Keep the budget tight: Qwen vision can loop-repeat lines until max tokens
 * when asked for open-ended OCR (seen as hundreds of duplicated menu lines).
 */
const TRANSCRIBE_PROMPT = `You are a careful OCR engine for Thai thermal receipts.
PRIORITY: every digit must be exact. Names may be approximate.
Read the IMAGE glyphs only. Output plain text lines in reading order.
Format each item row EXACTLY as: <qty>|<name>|<line_amount>
- qty = left number (integer)
- line_amount = RIGHTMOST money on that row (keep decimals like 178.00)
- Do NOT convert line_amount into unit price
Include store, phone, date, time, EVERY item row, EVERY promo/discount row (negative amounts), tax lines, จำนวน, รวม, ยอดสุทธิ / NET AMOUNT.
Identical promo rows that appear multiple times MUST all be kept (do not collapse repeats of ส่วนลด/โปรโมชั่น).
Also copy VAT / SURCHARGE / SERVICE TAX / CESS / ROUND OFF amount lines when printed.
STOP immediately after ยอดสุทธิ / NET AMOUNT / PromptPay / QR / เงินทอน. Do not continue past that.
Never invent dishes or amounts. At most 55 lines.
No JSON. No commentary. If a word is unreadable write [อ่านไม่ชัด].`;

/** Item/promo rows carry money — repeats are real (3× same SKU), not OCR loops. */
const isPricedRow = (line: string) =>
  /(\d+\s*[|｜].*[|｜]\s*-?\d)|(-?\d+(?:[.,]\d{1,2})\s*$)/.test(line);

/** Collapse runaway OCR loops, but keep repeated priced item/promo rows. */
const sanitizeTranscript = (raw: string): string => {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: string[] = [];
  let prev = "";
  let streak = 0;
  for (const line of lines) {
    if (line === prev) {
      streak += 1;
      // Same SKU / same promo can appear many times; header noise should not.
      const maxStreak = isPricedRow(line) ? 10 : 1;
      if (streak > maxStreak) continue;
    } else {
      streak = 0;
      prev = line;
    }
    out.push(line);
    if (out.length >= 80) break;
    if (
      /(ยอดสุทธิ|NET\s*AMOUNT|PromptPay|พร้อมเพย์)/i.test(line) &&
      out.length > 5
    ) {
      break;
    }
  }
  // Classic loop: one token dominates — never strip priced rows.
  const counts = new Map<string, number>();
  for (const l of out) counts.set(l, (counts.get(l) ?? 0) + 1);
  const maxDup = Math.max(0, ...counts.values());
  if (out.length >= 10 && maxDup / out.length > 0.4) {
    return out
      .filter((l, i, arr) => isPricedRow(l) || arr.indexOf(l) === i)
      .join("\n");
  }
  return out.join("\n");
};
const PROMPT = `You are a Thai restaurant receipt parser.
Extract receipt data from this text.
Return only JSON:
{
  "store_name": "",
  "date": "",
  "items": [
    {"name": "", "quantity": 1, "line_total": 0}
  ],
  "subtotal": 0,
  "vat_pct": null,
  "service_charge_pct": null,
  "total": 0
}

Rules:
- PRICE IS CRITICAL: copy every line_total digit exactly. Never invent, round, or shift amounts between rows.
- Include EVERY item row AND every promo/discount row before รวม/ยอดสุทธิ/NET AMOUNT. Do not truncate. Keep duplicate promo rows.
- OCR may use qty|name|line_amount — parse that pipe form too.
- name: copy from OCR text as-is. Slight OCR name typos are OK; never invent a dish.
- If there is a discount, voucher, coupon, or โปรโมชั่น line (e.g. "-40", "-99.00"), include it as an item with a negative line_total.
- Also include printed tax/fee amount rows as items when they add to the net total: VAT, SURCHARGE, SERVICE TAX, SB CESS, KKC, service charge, ROUND OFF (negative OK).
- date: use YYYY-MM-DD when present, otherwise null.
- vat_pct and service_charge_pct: percentages printed on the receipt, otherwise null.
- Pair each amount with the item on the same row.
- If only one amount is shown for an item row, return it as line_total (row total, already includes qty).
- If both unit price and line total are shown, return the RIGHTMOST amount as line_total.
- subtotal = sum of food/goods before tax when printed; total = ยอดสุทธิ / NET AMOUNT / Grand Total.
- Verify that the sum of ALL line_total values (items + discounts + tax rows) equals the printed NET/total.`;

// ── Helpers ───────────────────────────────────────────────────────────────────
const toNumber = (value: unknown): number =>
  Number(String(value ?? "").replace(",", ""));

const normalizeWhitespace = (value: string) => value.replace(/\s+/g, " ").trim();

const hasReadableName = (value: string) => /\p{L}/u.test(value);

/** Tax/fee rows that should become splitable items (absolute amounts). */
const isTaxOrFeeAmountLine = (line: string) =>
  /^(vat|tax|surcharge|service\s*tax|sb\s*cess|kkc|cess|round\s*off|service\s*charge|ภาษี|ค่าบริการ|เงินนอก|ทิป)\b/i.test(
    line.trim(),
  ) && /-?\d+(?:[.,]\d{1,2})/.test(line);

const isReceiptNoise = (line: string) => {
  // Keep absolute tax/fee rows — they explain subtotal vs NET gaps.
  if (isTaxOrFeeAmountLine(line)) return false;
  if (
    /(^(total|subtotal|cash|change)\b|รวม(?!\s*\d)|ภาษี(?!\s*\d)|เงินสด|ทอน|ยอดรวม|ยอดสุทธิ|NET\s*AMOUNT|ค่าบริการ(?!\s*\d)|ก่อนส่วนลด|จำนวน\s*:|เงินทอน|QR\s*สแกน)/i.test(
      line,
    )
  ) {
    if (!isTaxOrFeeAmountLine(line)) return true;
  }
  if (/^(table|cashier|date|time)\b/i.test(line)) return true;
  if (
    /^(qty|item|price|amount|particulars|rate)(\s+(qty|item|price|amount|particulars|rate))*$/i.test(
      line,
    )
  ) {
    return true;
  }
  return false;
};

const parseMoney = (value: string) => {
  const raw = String(value).trim();
  // Thai/EN receipts use 1,609.00 or 1.609,00 — strip thousands, keep decimal.
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) {
    return parseFloat(raw.replace(/,/g, ""));
  }
  if (/^\d{1,3}(\.\d{3})+(,\d+)$/.test(raw)) {
    return parseFloat(raw.replace(/\./g, "").replace(",", "."));
  }
  return parseFloat(raw.replace(/,/g, ""));
};
const isMoneyOnly = (line: string) => /^\d+[.,]\d{1,2}$/.test(line);
const isQuantityOnly = (line: string) => /^\d+$/.test(line);

const normalizeItem = (item: RawParsedItem): ParsedItem => {
  const quantity = Math.max(
    1,
    Math.floor(
      toNumber(item.quantity ?? item.qty ?? item.count ?? item["จำนวน"]) || 1,
    ),
  );
  const reportedUnitPrice =
    item.unit_price ??
    item.unitPrice ??
    item.price ??
    item["ราคา"] ??
    item["ราคาต่อหน่วย"];
  const reportedLineTotal =
    item.line_total ??
    item.lineTotal ??
    item.amount ??
    item.total ??
    item["ยอดรวม"];

  const numUnitPrice =
    reportedUnitPrice !== undefined &&
    reportedUnitPrice !== null &&
    String(reportedUnitPrice).trim() !== ""
      ? toNumber(reportedUnitPrice)
      : null;
  const numLineTotal =
    reportedLineTotal !== undefined &&
    reportedLineTotal !== null &&
    String(reportedLineTotal).trim() !== ""
      ? toNumber(reportedLineTotal)
      : null;

  let unitPrice =
    numUnitPrice ?? (numLineTotal !== null ? numLineTotal / quantity : 0);

  const rawName = String(
    item.name ??
      item.item ??
      item.item_name ??
      item.menu ??
      item.description ??
      item["ชื่อ"] ??
      item["ชื่อสินค้า"] ??
      item["รายการ"] ??
      item["เมนู"] ??
      "",
  )
    .replace(/\|/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // If the item name clearly denotes a discount and price was returned positive, convert to negative
  if (/(ส่วนลด|discount|voucher|coupon|คูปอง)/i.test(rawName) && unitPrice > 0) {
    unitPrice = -unitPrice;
  }

  return {
    name: rawName,
    quantity,
    unit_price: Math.round(unitPrice * 100) / 100,
  };
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" ? value as Record<string, unknown> : {};

const firstDefined = (sources: Record<string, unknown>[], keys: string[]) => {
  for (const source of sources) {
    for (const key of keys) {
      if (source[key] !== undefined && source[key] !== null) return source[key];
    }
  }
  return undefined;
};

const optionalNumber = (value: unknown): number | null => {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  const number = toNumber(value);
  return Number.isFinite(number) ? number : null;
};

const optionalPercentage = (value: unknown): number | null => {
  const number = optionalNumber(value);
  return number !== null && number >= 0 && number <= 100 ? number : null;
};

const normalizeReceiptDate = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;

  const localDate = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (localDate) {
    const [, day, month, rawYear] = localDate;
    const year = Number(rawYear) > 2400 ? Number(rawYear) - 543 : Number(rawYear);
    const date = new Date(Date.UTC(year, Number(month) - 1, Number(day)));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === Number(month) - 1 &&
      date.getUTCDate() === Number(day)
    ) {
      return date.toISOString().slice(0, 10);
    }
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

const emptyReceipt = (items: ParsedItem[]): ParsedReceipt => ({
  items,
  store_name: null,
  date: null,
  vat_pct: null,
  service_charge_pct: null,
  subtotal: null,
  total: null,
});

const parseItems = (content: string): ParsedReceipt => {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const arrayStart = cleaned.indexOf("[");
  const arrayEnd = cleaned.lastIndexOf("]");
  const json =
    arrayStart >= 0 &&
    (start < 0 || arrayStart < start) &&
    arrayEnd >= arrayStart
      ? cleaned.slice(arrayStart, arrayEnd + 1)
      : start >= 0 && end >= start
        ? cleaned.slice(start, end + 1)
        : cleaned;
  const parsed = JSON.parse(json) as
    | NestedParsedItemsResponse
    | RawParsedItem[];
  const response = Array.isArray(parsed) ? null : parsed;
  const items = Array.isArray(parsed)
    ? parsed
    : response?.items ??
      response?.line_items ??
      response?.receipt_items ??
      response?.data?.items ??
      response?.receipt?.items;
  if (!Array.isArray(items))
    throw new Error("LLM returned no items array");

  const sources = response
    ? [response, asRecord(response.data), asRecord(response.receipt)]
    : [];
  const normalizedItems = items
    .map(normalizeItem)
    .filter((i) => i.name && i.unit_price !== 0);
  const vatPct = optionalPercentage(firstDefined(sources, ["vat_pct", "vat_percentage", "vat"]));
  const serviceChargePct = optionalPercentage(
    firstDefined(sources, ["service_charge_pct", "service_charge_percentage", "service_charge", "service"]),
  );

  return {
    ...emptyReceipt(normalizedItems),
    store_name: String(
      firstDefined(sources, ["store_name", "merchant_name", "store", "merchant"]) ?? "",
    ).trim() || null,
    date: normalizeReceiptDate(firstDefined(sources, ["date", "receipt_date", "transaction_date"])),
    vat_pct: vatPct,
    service_charge_pct: serviceChargePct,
    subtotal: optionalNumber(firstDefined(sources, ["subtotal", "sub_total"])),
    total: optionalNumber(firstDefined(sources, ["total", "grand_total"])),
  };
};

// ── Stage 1: vision OCR → plain text ─────────────────────────────────────────
const transcribeWithModel = async (
  model: string,
  imageBase64: string,
  imageMimeType: string,
): Promise<{ ok: true; text: string } | { ok: false; quota: boolean; error: string }> => {
  const apiKey = ocrApiKey();
  if (!apiKey) throw new Error("OCR_API_KEY not set");

  const url = ocrBaseUrl();
  const gemini = isGeminiEndpoint(url);
  const res = await providerFetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      // Long promo receipts need ~40–55 lines; keep under free OTPM.
      max_completion_tokens: 1000,
      // Groq-only: "none" reads dense Thai receipts worse; default enables thinking.
      ...(gemini ? {} : { reasoning_effort: "default" }),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: TRANSCRIBE_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${imageMimeType};base64,${imageBase64}` },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return {
      ok: false,
      quota: shouldFallbackModel(res.status, err),
      error: `OCR transcribe (${model}) responded ${res.status}: ${err}`,
    };
  }

  const body = (await res.json()) as ChatCompletionResponse;
  const content = body.choices?.[0]?.message?.content?.trim();
  if (!content) {
    return { ok: false, quota: false, error: `OCR transcribe (${model}) empty response` };
  }
  return { ok: true, text: sanitizeTranscript(content) };
};

const transcribeImage = async (
  imageBase64: string,
  imageMimeType: string,
): Promise<string> => {
  const models = ocrModels();
  let lastError = "OCR transcribe failed";

  for (let i = 0; i < models.length; i++) {
    const model = models[i]!;
    const result = await transcribeWithModel(model, imageBase64, imageMimeType);
    if (result.ok) {
      if (i > 0) console.warn(`[ocr] Fell back to ${model}`);
      return result.text;
    }
    lastError = result.error;
    if (result.quota && i < models.length - 1) {
      console.warn(
        `[ocr] ${model} unavailable/quota, trying ${models[i + 1]}`,
      );
      continue;
    }
    throw new Error(result.error);
  }

  throw new Error(lastError);
};

// ── Stage 2: text AI → structured JSON ───────────────────────────────────────
const callTextOnce = async (
  apiKey: string,
  model: string,
  rawText: string,
  useJsonObject: boolean,
): Promise<ParsedReceipt> => {
  const res = await providerFetch(aiBaseUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      // Long receipts need room for every line_total; OTPM soft-cap ~2k on free.
      max_completion_tokens: 1800,
      ...(useJsonObject ? { response_format: { type: "json_object" } } : {}),
      messages: [
        {
          role: "user",
          content: useJsonObject
            ? `${PROMPT}\n\nOCR text from receipt:\n"""\n${rawText}\n"""`
            : `${PROMPT}\n\nOCR text from receipt:\n"""\n${rawText}\n"""\n\nReturn ONLY the JSON object with EVERY item row.`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    const error = new Error(`AI parse (${model}) responded ${res.status}: ${err}`);
    (error as Error & { fallback?: boolean }).fallback = shouldFallbackModel(
      res.status,
      err,
    );
    throw error;
  }
  const body = (await res.json()) as ChatCompletionResponse;
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error(`AI parse (${model}) empty response`);
  return parseItems(content);
};

const callText = async (rawText: string): Promise<ParsedReceipt> => {
  const apiKey = aiApiKey();
  if (!apiKey) throw new Error("AI_API_KEY (or OCR_API_KEY) not set");

  // Long Thai OCR often fails json_object validation on free gpt-oss — prefer plain.
  const preferPlain = rawText.split(/\r?\n/).filter(Boolean).length >= 12;
  const order = preferPlain ? [false, true] : [true, false];
  const models = aiModels();

  let lastError: Error | null = null;
  for (let i = 0; i < models.length; i++) {
    const model = models[i]!;
    for (const useJsonObject of order) {
      try {
        const parsed = await callTextOnce(apiKey, model, rawText, useJsonObject);
        if (i > 0) console.warn(`[ocr] AI fell back to ${model}`);
        return parsed;
      } catch (err) {
        lastError = err as Error;
        const msg = lastError.message;
        if (/json_validate_failed|json_object|empty response/i.test(msg)) continue;
        const canFallback =
          (lastError as Error & { fallback?: boolean }).fallback &&
          i < models.length - 1;
        if (canFallback) {
          console.warn(
            `[ocr] AI ${model} unavailable/quota, trying ${models[i + 1]}`,
          );
          break;
        }
        throw lastError;
      }
    }
  }
  throw lastError ?? new Error("AI parse failed");
};

// ── Regex fallback ────────────────────────────────────────────────────────────
const regexFallback = (
  rawText: string,
  options: { allowUnnamedRows?: boolean } = {},
): ParsedItem[] => {
  const items: ParsedItem[] = [];
  const lines = rawText.split(/\r?\n/);
  const hasTableHeader = /(qty|item|price|amount)/i.test(rawText);
  const tableLineRegex =
    /^(\d+)\s+(.+?)\s+(\d+(?:[.,]\d{1,2})?)\s+(\d+(?:[.,]\d{1,2})?)$/;
  const compactTableLineRegex =
    /^(\d+)([^\d\s].*?)\s+(\d+(?:[.,]\d{1,2})?)\s+(\d+(?:[.,]\d{1,2})?)$/u;
  const numericTableLineRegex =
    /^(\d+)\s+(\d+(?:[.,]\d{1,2})?)\s+(\d+(?:[.,]\d{1,2})?)$/;
  const qtyNamePriceRegex =
    /^(\d+)\s+(.+?)\s+(\d+(?:[.,]\d{1,2})?)$/;
  const lineRegex =
    /^(.+?)\s+(?:x|X|×)?\s*(\d+)?\s+(\d+(?:[.,]\d{1,2})?)\s*$/;

  const pipeLineRegex =
    /^(\d+)\s*[|｜]\s*(.+?)\s*[|｜]\s*(-?\d+(?:[.,]\d{1,2})?)\s*$/;
  const taxAmountRegex =
    /^(vat|tax|surcharge|service\s*tax|sb\s*cess|kkc|cess|round\s*off|service\s*charge|ภาษี(?:มูลค่าเพิ่ม)?|ค่าบริการ)\s*:?\s*(-?\d+(?:[.,]\d{1,2})?)\s*$/i;

  /** Thai thermal receipts print ROW total on the right, not unit price. */
  const addFromLineTotal = (name: string, quantity: number, lineTotal: number) => {
    const qty = Math.max(1, Math.floor(quantity) || 1);
    const unitPrice = qty > 0 ? lineTotal / qty : lineTotal;
    const cleanName = normalizeWhitespace(name.replace(/[|｜]/g, " "));
    if (!cleanName || isReceiptNoise(cleanName)) return;
    if (!options.allowUnnamedRows && !hasReadableName(cleanName)) return;
    if (!isFinite(unitPrice) || unitPrice === 0) return;
    // Promo/discount rows must be negative (or zero). A large positive
    // "โปรโมชั่น … 835" is almost always the pre-discount subtotal leaked in.
    if (
      /(โปรโมช|ส่วนลด|discount|promo)/i.test(cleanName) &&
      lineTotal > 0
    ) {
      return;
    }
    items.push({
      name: cleanName,
      quantity: qty,
      unit_price: Math.round(unitPrice * 100) / 100,
    });
  };

  for (const raw of lines) {
    const line = normalizeWhitespace(raw);
    if (!line) continue;

    const taxMatch = line.match(taxAmountRegex);
    if (taxMatch) {
      addFromLineTotal(taxMatch[1], 1, parseMoney(taxMatch[2]));
      continue;
    }

    if (isReceiptNoise(line)) continue;

    const pipeMatch = line.match(pipeLineRegex);
    if (pipeMatch) {
      addFromLineTotal(
        pipeMatch[2],
        parseInt(pipeMatch[1], 10),
        parseMoney(pipeMatch[3]),
      );
      continue;
    }

    const tableMatch =
      line.match(tableLineRegex) ?? line.match(compactTableLineRegex);
    if (tableMatch) {
      // qty name unit lineTotal — prefer rightmost amount as line total
      const qty = parseInt(tableMatch[1], 10);
      const lineTotal = parseMoney(tableMatch[4] ?? tableMatch[3]);
      addFromLineTotal(tableMatch[2], qty, lineTotal);
      continue;
    }

    const numericTableMatch = line.match(numericTableLineRegex);
    if (numericTableMatch) {
      if (options.allowUnnamedRows && hasTableHeader) {
        const qty = parseInt(numericTableMatch[1], 10);
        // Prefer amount column (last) when present
        const lineTotal = parseMoney(
          numericTableMatch[3] ?? numericTableMatch[2],
        );
        addFromLineTotal(`Receipt item ${items.length + 1}`, qty, lineTotal);
      }
      continue;
    }

    const qtyNamePriceMatch = line.match(qtyNamePriceRegex);
    if (qtyNamePriceMatch) {
      addFromLineTotal(
        qtyNamePriceMatch[2],
        parseInt(qtyNamePriceMatch[1], 10),
        parseMoney(qtyNamePriceMatch[3]),
      );
      continue;
    }

    const m = line.match(lineRegex);
    if (!m) continue;
    const name = m[1].trim();
    const quantity = m[2] ? parseInt(m[2], 10) : 1;
    const total = parseMoney(m[3]);
    addFromLineTotal(name, quantity, total);
  }
  if (items.length > 0) return items;

  const splitItems = parseSplitTableLines(rawText, options);
  if (splitItems.length > 0) return splitItems;

  return parseSeparatedReceiptColumns(rawText, options);
};

const getTableCandidateLines = (rawText: string): string[] => {
  const lines: string[] = [];
  let sawTableHeader = false;
  let sawItemLikeLine = false;

  for (const raw of rawText.split(/\r?\n/)) {
    const line = normalizeWhitespace(raw);
    if (!line) continue;

    if (/(qty|item|price|amount)/i.test(line)) {
      sawTableHeader = true;
      continue;
    }

    if (
      /(total|subtotal|vat|tax|service|change|ยอดรวม|ยอดสุทธิ|ภาษี|ค่าบริการ)/i.test(line)
    ) {
      if (sawTableHeader || sawItemLikeLine) break;
      continue;
    }

    if (isReceiptNoise(line)) continue;

    lines.push(line);
    if (sawTableHeader || hasReadableName(line) || isMoneyOnly(line)) {
      sawItemLikeLine = true;
    }
  }

  return lines;
};

const parseSplitTableLines = (
  rawText: string,
  options: { allowUnnamedRows?: boolean },
): ParsedItem[] => {
  const lines = getTableCandidateLines(rawText);
  const leadingQuantities = lines.findIndex((line) => !isQuantityOnly(line));
  if (leadingQuantities >= 2) {
    const columnItems = parseColumnSplitRows(lines, options);
    if (columnItems.length > 0) return columnItems;
  }

  const sequentialItems = parseSequentialSplitRows(lines, options);
  if (sequentialItems.length > 0) return sequentialItems;

  return parseColumnSplitRows(lines, options);
};

const makeParsedItem = (
  name: string,
  quantity: number,
  unitPrice: number,
  options: { allowUnnamedRows?: boolean },
): ParsedItem | null => {
  const cleanName = normalizeWhitespace(name);
  if (!cleanName && !options.allowUnnamedRows) return null;
  if (cleanName && isReceiptNoise(cleanName)) return null;
  if (!options.allowUnnamedRows && !hasReadableName(cleanName)) return null;
  if (!isFinite(unitPrice) || unitPrice === 0) return null;

  return {
    name: cleanName,
    quantity: Math.max(1, Math.floor(quantity) || 1),
    unit_price: unitPrice,
  };
};

const parseSequentialSplitRows = (
  lines: string[],
  options: { allowUnnamedRows?: boolean },
): ParsedItem[] => {
  const items: ParsedItem[] = [];

  for (let i = 0; i < lines.length; ) {
    if (!isQuantityOnly(lines[i])) {
      i += 1;
      continue;
    }

    const quantity = parseInt(lines[i], 10);
    i += 1;

    const nameParts: string[] = [];
    while (
      i < lines.length &&
      !isMoneyOnly(lines[i]) &&
      !isQuantityOnly(lines[i])
    ) {
      nameParts.push(lines[i]);
      i += 1;
    }

    if (i >= lines.length || !isMoneyOnly(lines[i])) continue;

    const name =
      nameParts.length > 0 ? nameParts.join(" ") : `Receipt item ${items.length + 1}`;
    const lineTotal = parseMoney(lines[i]);
    i += 1;

    // If both unit and amount columns exist, keep the last (amount/line total).
    if (i < lines.length && isMoneyOnly(lines[i])) {
      // overwrite with rightmost money as line total
      const amount = parseMoney(lines[i]);
      i += 1;
      const qty = Math.max(1, quantity);
      const item = makeParsedItem(name, qty, amount / qty, options);
      if (item) items.push(item);
      continue;
    }

    const qty = Math.max(1, quantity);
    const item = makeParsedItem(name, qty, lineTotal / qty, options);
    if (item) items.push(item);
  }

  return items;
};

const parseColumnSplitRows = (
  lines: string[],
  options: { allowUnnamedRows?: boolean },
): ParsedItem[] => {
  const quantities = lines.filter(isQuantityOnly).map((line) => parseInt(line, 10));
  const names = lines.filter(
    (line) => !isQuantityOnly(line) && !isMoneyOnly(line) && hasReadableName(line),
  );
  const prices = lines.filter(isMoneyOnly).map(parseMoney);
  const itemCount = Math.min(names.length, prices.length);

  if (itemCount === 0) return [];

  const items: ParsedItem[] = [];
  for (let i = 0; i < itemCount; i++) {
    const qty = Math.max(1, quantities[i] ?? 1);
    // Money column on Thai slips is usually line total.
    const item = makeParsedItem(names[i], qty, prices[i] / qty, options);
    if (item) items.push(item);
  }

  return items;
};

const isLikelyMenuName = (line: string): boolean => {
  if (!line || isReceiptNoise(line)) return false;
  const hasThai = /\p{Script=Thai}/u.test(line);
  if (
    /(inv|invoice|date|tel|phone|tax|vat|payment|promptpay|cashier|table|address|good day cafe|cafe|thank you)/i.test(
      line,
    )
  ) {
    return false;
  }
  if (/^[A-Z0-9\s:./-]+$/.test(line)) return false;
  if (/[A-Za-z]/.test(line) && /\d/.test(line) && !hasThai) return false;
  if (/^\d/.test(line) && !hasThai) return false;
  if (isMoneyOnly(line) || isQuantityOnly(line)) return false;

  return hasReadableName(line);
};

const parseSeparatedReceiptColumns = (
  rawText: string,
  options: { allowUnnamedRows?: boolean },
): ParsedItem[] => {
  const lines = rawText.split(/\r?\n/).map(normalizeWhitespace).filter(Boolean);
  const qtyHeaderIndex = lines.findIndex((line) => /qty\s+item/i.test(line));
  const priceHeaderIndex = lines.findIndex((line) =>
    /price\s+amount/i.test(line),
  );

  if (qtyHeaderIndex < 0 || priceHeaderIndex < 0) return [];

  const itemLines = lines.slice(qtyHeaderIndex + 1, priceHeaderIndex);
  const quantities: number[] = [];
  const names: string[] = [];
  let currentNameParts: string[] = [];

  const flushName = () => {
    const name = currentNameParts.filter(isLikelyMenuName).join(" ");
    names.push(name);
    currentNameParts = [];
  };

  for (const line of itemLines) {
    if (/(subtotal|total|service|payment|promptpay|thank you|price\s+amount)/i.test(line)) {
      if (quantities.length > 0) break;
      continue;
    }

    if (/(vat|tax)/i.test(line)) {
      continue;
    }

    const inlineQuantityItem = line.match(/^(\d+)\s+(.+)$/);
    if (inlineQuantityItem && parseInt(inlineQuantityItem[1], 10) <= 20) {
      if (quantities.length > names.length) flushName();
      quantities.push(parseInt(inlineQuantityItem[1], 10));
      currentNameParts.push(inlineQuantityItem[2]);
      continue;
    }

    if (isQuantityOnly(line)) {
      if (quantities.length > names.length) flushName();
      quantities.push(parseInt(line, 10));
      continue;
    }

    if (quantities.length > names.length) {
      currentNameParts.push(line);
    }
  }
  if (quantities.length > names.length) flushName();

  const prices: number[] = [];
  for (const line of lines.slice(priceHeaderIndex + 1)) {
    if (/(payment|promptpay|cash|thank you)/i.test(line)) {
      if (prices.length > 0) break;
      continue;
    }

    if (/(subtotal|total|vat|tax|service|change|ยอดรวม|ภาษี|ค่าบริการ)/i.test(line)) {
      continue;
    }

    const numbers = line.match(/\d+(?:[.,]\d{1,2})?/g) ?? [];
    if (numbers.length === 0) continue;
    prices.push(parseMoney(numbers[0]!));
  }

  const itemCount = Math.min(
    prices.length,
    Math.max(quantities.length, names.length),
  );
  if (itemCount === 0) return [];

  if (!options.allowUnnamedRows && names.filter(Boolean).length < itemCount) {
    return [];
  }

  const items: ParsedItem[] = [];
  for (let i = 0; i < itemCount; i++) {
    const qty = Math.max(1, quantities[i] ?? 1);
    const item = makeParsedItem(names[i] ?? "", qty, prices[i] / qty, {
      ...options,
      allowUnnamedRows: true,
    });
    if (item) items.push(item);
  }

  return items;
};

// ── Totals / candidate scoring ────────────────────────────────────────────────
const itemsLineSum = (items: ParsedItem[]) =>
  Math.round(
    items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0) * 100,
  ) / 100;

const extractPrintedTotals = (
  transcript: string,
): { total: number | null; subtotal: number | null } => {
  let total: number | null = null;
  let subtotal: number | null = null;
  for (const raw of transcript.split(/\r?\n/)) {
    const line = normalizeWhitespace(raw);
    if (!line) continue;
    const money = line.match(
      /(-?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|-?\d+\.\d{1,2}|-?\d+)/,
    );
    if (!money) continue;
    const value = parseMoney(money[1]!);
    if (!Number.isFinite(value)) continue;
    if (/ยอดสุทธิ|NET\s*AMOUNT|grand\s*total/i.test(line)) {
      total = value;
    } else if (/^total\b/i.test(line) && !/net/i.test(line)) {
      // "Total 225" on tax receipts is usually subtotal before VAT.
      if (subtotal === null) subtotal = value;
      if (total === null) total = value;
    } else if (
      /ยอดรวม|รวมเงิน|subtotal|รวม(?!\s*vat)/i.test(line) &&
      !/จำนวน/.test(line)
    ) {
      if (subtotal === null) subtotal = value;
      if (total === null) total = value;
    }
  }
  return { total, subtotal };
};

const priceError = (items: ParsedItem[], target: number | null) => {
  if (target === null || items.length === 0) return Number.POSITIVE_INFINITY;
  return Math.abs(itemsLineSum(items) - target);
};

const pickBestItems = (
  candidates: ParsedItem[][],
  printedTotal: number | null,
): ParsedItem[] => {
  const usable = candidates.filter((c) => c.length > 0);
  if (usable.length === 0) return [];
  usable.sort((a, b) => {
    const errA = priceError(a, printedTotal);
    const errB = priceError(b, printedTotal);
    if (errA !== errB) return errA - errB;
    return b.length - a.length;
  });
  return usable[0]!;
};

const mergeReceipt = (
  base: ParsedReceipt,
  items: ParsedItem[],
  printed: { total: number | null; subtotal: number | null },
): ParsedReceipt => ({
  ...base,
  items,
  subtotal: base.subtotal ?? printed.subtotal,
  total: base.total ?? printed.total ?? (items.length ? itemsLineSum(items) : null),
});

const collectTranscriptAmounts = (transcript: string): Map<number, number> => {
  const counts = new Map<number, number>();
  for (const raw of transcript.split(/\r?\n/)) {
    const line = normalizeWhitespace(raw);
    if (!line || isReceiptNoise(line)) continue;
    // Prefer pipe / trailing money on item-like rows.
    const m =
      line.match(/[|｜]\s*(-?\d+(?:[.,]\d{1,2})?)\s*$/) ??
      line.match(/(\d+)\s+.+\s+(-?\d+(?:[.,]\d{1,2})?)\s*$/) ??
      line.match(/(-?\d+(?:[.,]\d{1,2})?)\s*$/);
    if (!m) continue;
    const amount = parseMoney(m[m.length - 1]!);
    if (!Number.isFinite(amount)) continue;
    counts.set(amount, (counts.get(amount) ?? 0) + 1);
  }
  return counts;
};

/** If exactly one line absorbs the sum-vs-printed gap, fix that amount. */
const repairPricesToPrintedTotal = (
  items: ParsedItem[],
  printedTotal: number | null,
  transcript: string,
): ParsedItem[] => {
  if (printedTotal === null || items.length === 0) return items;
  const sum = itemsLineSum(items);
  const diff = Math.round((sum - printedTotal) * 100) / 100;
  if (Math.abs(diff) < 0.05) return items;
  // Only attempt small single-row OCR digit slips.
  if (Math.abs(diff) > 200) return items;

  const transcriptAmounts = collectTranscriptAmounts(transcript);
  const itemAmountCounts = new Map<number, number>();
  for (const item of items) {
    const lineTotal = Math.round(item.unit_price * item.quantity * 100) / 100;
    itemAmountCounts.set(lineTotal, (itemAmountCounts.get(lineTotal) ?? 0) + 1);
  }

  const commonDigitSwaps = new Set([
    "8:6",
    "6:8",
    "0:8",
    "8:0",
    "5:6",
    "6:5",
    "1:7",
    "7:1",
    "3:8",
    "8:3",
    "0:6",
    "6:0",
  ]);

  const candidates: Array<{ index: number; unit_price: number; score: number }> = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    const lineTotal = Math.round(item.unit_price * item.quantity * 100) / 100;
    const correctedLine = Math.round((lineTotal - diff) * 100) / 100;
    if (!Number.isFinite(correctedLine)) continue;
    // Keep discounts negative / positives positive.
    if (lineTotal > 0 && correctedLine <= 0) continue;
    if (lineTotal < 0 && correctedLine >= 0) continue;
    const unit = Math.round((correctedLine / item.quantity) * 100) / 100;
    const origDigits = String(Math.abs(Math.trunc(lineTotal)));
    const corrDigits = String(Math.abs(Math.trunc(correctedLine)));
    if (origDigits.length !== corrDigits.length) continue;

    let diffs = 0;
    let commonSwap = false;
    for (let c = 0; c < origDigits.length; c++) {
      if (origDigits[c] === corrDigits[c]) continue;
      diffs += 1;
      if (commonDigitSwaps.has(`${origDigits[c]}:${corrDigits[c]}`)) commonSwap = true;
    }
    // Only single-digit OCR slips.
    if (diffs !== 1) continue;

    let score = commonSwap ? 10 : 1;
    const tCorrect = transcriptAmounts.get(correctedLine) ?? 0;
    const iCorrect = itemAmountCounts.get(correctedLine) ?? 0;
    const tOrig = transcriptAmounts.get(lineTotal) ?? 0;
    const iOrig = itemAmountCounts.get(lineTotal) ?? 0;
    if (tCorrect > iCorrect) score += 6;
    if (iOrig > tOrig) score += 4;
    if (tCorrect > 0) score += 2;
    candidates.push({ index: i, unit_price: unit, score });
  }

  if (candidates.length === 0) return items;
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0]!;
  // Require a clear winner — wrong-row repair is worse than a sum mismatch warn.
  if (candidates.length > 1 && best.score <= candidates[1]!.score) return items;

  const next = items.map((item, idx) =>
    idx === best.index ? { ...item, unit_price: best.unit_price } : item,
  );
  if (priceError(next, printedTotal) > 0.05) return items;
  console.warn(
    `[ocr] Repaired item[${best.index}] price to hit printed total ${printedTotal}`,
  );
  return next;
};

// ── Main export ───────────────────────────────────────────────────────────────
export const parseReceiptText = async (
  rawText: string,
  imageBase64?: string,
  imageMimeType: string = "image/jpeg",
): Promise<ParsedReceipt> => {
  let transcript = rawText.trim();

  const runStages = async (text: string) => {
    const printed = extractPrintedTotals(text);
    const regexItems = regexFallback(text);
    const looseRegexItems = regexFallback(text, { allowUnnamedRows: true });
    let aiParsed: ParsedReceipt | null = null;
    if (text) {
      try {
        aiParsed = await callText(text);
      } catch (err) {
        console.warn(
          "[ocr] AI parse failed, using regex fallback:",
          (err as Error).message,
        );
      }
    }
    const targetTotal =
      printed.total ??
      printed.subtotal ??
      aiParsed?.total ??
      aiParsed?.subtotal ??
      null;
    let bestItems = pickBestItems(
      [aiParsed?.items ?? [], regexItems, looseRegexItems],
      targetTotal,
    );
    bestItems = repairPricesToPrintedTotal(bestItems, targetTotal, text);
    return { printed, aiParsed, targetTotal, bestItems };
  };

  // 1) Vision OCR → plain text only
  if (imageBase64) {
    try {
      const fromImage = await transcribeImage(imageBase64, imageMimeType);
      if (fromImage) transcript = fromImage;
    } catch (err) {
      console.warn("[ocr] Transcribe failed:", (err as Error).message);
    }
  }

  let { printed, aiParsed, targetTotal, bestItems } = await runStages(transcript);

  // 2) If prices miss the printed total badly, one OCR retry focused on digits.
  if (
    imageBase64 &&
    targetTotal !== null &&
    (bestItems.length === 0 || priceError(bestItems, targetTotal) > 1)
  ) {
    try {
      console.warn("[ocr] Sum mismatch — retrying digit-focused OCR");
      const retry = await transcribeImage(imageBase64, imageMimeType);
      if (retry && retry !== transcript) {
        transcript = retry;
        ({ printed, aiParsed, targetTotal, bestItems } = await runStages(transcript));
      }
    } catch (err) {
      console.warn("[ocr] OCR retry failed:", (err as Error).message);
    }
  }

  if (bestItems.length === 0) {
    console.warn("[ocr] No receipt items detected.");
    return emptyReceipt([]);
  }

  const err = priceError(bestItems, targetTotal);
  if (targetTotal !== null && err > 0.05) {
    console.warn(
      `[ocr] Best items sum=${itemsLineSum(bestItems)} vs printed=${targetTotal} (err=${err})`,
    );
  }

  // Keep AI metadata; prices/items come from the best-scoring candidate.
  return mergeReceipt(aiParsed ?? emptyReceipt(bestItems), bestItems, printed);
};
