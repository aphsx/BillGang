import { config } from "dotenv";

config({ path: ".env", quiet: true });
config({ path: "../.env", quiet: true });
config({ path: "backend/.env", quiet: true });

const DEFAULT_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

/** Stage 1 — vision OCR (image → plain text). */
const ocrApiKey = () => process.env.OCR_API_KEY || "";
const ocrBaseUrl = () => process.env.OCR_BASE_URL || DEFAULT_CHAT_URL;
const ocrModel = () => process.env.OCR_MODEL || "qwen/qwen3.8-27b";

/** Stage 2 — text AI (OCR text → JSON). Falls back to OCR_* if unset. */
const aiApiKey = () => process.env.AI_API_KEY || process.env.OCR_API_KEY || "";
const aiBaseUrl = () =>
  process.env.AI_BASE_URL || process.env.OCR_BASE_URL || DEFAULT_CHAT_URL;
const aiModel = () => process.env.AI_MODEL || "openai/gpt-oss-20b";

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
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OCR_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("OCR provider timed out");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// ── Prompts ───────────────────────────────────────────────────────────────────
/**
 * Stage 1: vision → plain text only.
 * Keep the budget tight: Qwen vision can loop-repeat lines until max tokens
 * when asked for open-ended OCR (seen as hundreds of duplicated menu lines).
 */
const TRANSCRIBE_PROMPT = `You are a careful OCR engine for Thai thermal receipts.
Read the IMAGE glyphs only. Output plain text lines in reading order.
Format each item row as: <qty> <exact Thai/English name> <amount>
Include store name, phone, date, time, every item row, จำนวน, รวม, ยอดสุทธิ.
STOP immediately after ยอดสุทธิ / PromptPay / QR. Do not continue past that.
Never invent dishes. Never repeat the same line. At most 40 lines.
No JSON. No commentary. If a word is unreadable write [อ่านไม่ชัด].`;

/** Collapse consecutive duplicate lines and cut runaway OCR loops. */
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
      if (streak >= 2) continue; // keep at most one duplicate
    } else {
      streak = 0;
      prev = line;
    }
    out.push(line);
    if (out.length >= 60) break;
    if (/ยอดสุทธิ|PromptPay|พร้อมเพย์/i.test(line) && out.length > 5) break;
  }
  // Drop if >40% of lines are the same token (classic loop)
  const counts = new Map<string, number>();
  for (const l of out) counts.set(l, (counts.get(l) ?? 0) + 1);
  const maxDup = Math.max(0, ...counts.values());
  if (out.length >= 10 && maxDup / out.length > 0.4) {
    return out.filter((l, i, arr) => arr.indexOf(l) === i).join("\n");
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
- name: copy the item name exactly from the OCR text. Never translate, autocorrect, normalize, guess, or invent a name.
- Preserve unusual Thai spellings, spaces, punctuation, Latin characters, and digits exactly as provided.
- If there is a discount, voucher, or coupon line (e.g. "ส่วนลด", "Discount", "-40"), include it as an item with a negative line_total (e.g. -40).
- date: use YYYY-MM-DD when present, otherwise null.
- vat_pct and service_charge_pct: percentages printed on the receipt, otherwise null.
- Pair each amount with the item on the same row; never shift amounts between rows.
- If only one amount is shown for an item row, return it as line_total.
- If both unit price and line total are shown, return the line total/AMOUNT value as line_total.
- Verify that the sum of line_total values equals the printed subtotal or total.`;

// ── Helpers ───────────────────────────────────────────────────────────────────
const toNumber = (value: unknown): number =>
  Number(String(value ?? "").replace(",", ""));

const normalizeWhitespace = (value: string) => value.replace(/\s+/g, " ").trim();

const hasReadableName = (value: string) => /\p{L}/u.test(value);

const isReceiptNoise = (line: string) => {
  if (
    /(total|subtotal|vat|tax|service|cash|change|รวม|ภาษี|เงินสด|ทอน|ยอดรวม|ยอดสุทธิ|ค่าบริการ)/i.test(
      line,
    )
  ) {
    return true;
  }
  if (/^(table|cashier|date|time)\b/i.test(line)) return true;
  if (/^(qty|item|price|amount)(\s+(qty|item|price|amount))*$/i.test(line)) {
    return true;
  }
  return false;
};

const parseMoney = (value: string) => parseFloat(value.replace(",", "."));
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
  ).trim();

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
const transcribeImage = async (
  imageBase64: string,
  imageMimeType: string,
): Promise<string> => {
  const apiKey = ocrApiKey();
  if (!apiKey) throw new Error("OCR_API_KEY not set");

  const res = await providerFetch(ocrBaseUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: ocrModel(),
      temperature: 0,
      // Groq free OTPM for this model is ~1000; keep headroom.
      max_completion_tokens: 800,
      // "none" reads dense Thai receipts worse; default enables thinking.
      reasoning_effort: "default",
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
    throw new Error(`OCR transcribe responded ${res.status}: ${err}`);
  }

  const body = (await res.json()) as ChatCompletionResponse;
  const content = body.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("OCR transcribe empty response");
  return sanitizeTranscript(content);
};

// ── Stage 2: text AI → structured JSON ───────────────────────────────────────
const callText = async (rawText: string): Promise<ParsedReceipt> => {
  const apiKey = aiApiKey();
  if (!apiKey) throw new Error("AI_API_KEY (or OCR_API_KEY) not set");

  const res = await providerFetch(aiBaseUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: aiModel(),
      temperature: 0,
      max_completion_tokens: 900,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: `${PROMPT}\n\nOCR text from receipt:\n"""\n${rawText}\n"""`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    // Some free-tier text models reject json_object on long Thai OCR; retry plain.
    if (res.status === 400 && /json_validate_failed|json_object/i.test(err)) {
      const retry = await providerFetch(aiBaseUrl(), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: aiModel(),
          temperature: 0,
          max_completion_tokens: 900,
          messages: [
            {
              role: "user",
              content: `${PROMPT}\n\nOCR text from receipt:\n"""\n${rawText}\n"""\n\nReturn ONLY the JSON object.`,
            },
          ],
        }),
      });
      if (!retry.ok) {
        throw new Error(`AI parse responded ${retry.status}: ${await retry.text()}`);
      }
      const retryBody = (await retry.json()) as ChatCompletionResponse;
      const retryContent = retryBody.choices?.[0]?.message?.content;
      if (!retryContent) throw new Error("AI parse empty response");
      return parseItems(retryContent);
    }
    throw new Error(`AI parse responded ${res.status}: ${err}`);
  }

  const body = (await res.json()) as ChatCompletionResponse;
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI parse empty response");
  return parseItems(content);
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

  const addItem = (name: string, quantity: number, unitPrice: number) => {
    const cleanName = normalizeWhitespace(name);
    if (!cleanName || isReceiptNoise(cleanName)) return;
    if (!options.allowUnnamedRows && !hasReadableName(cleanName)) return;
    if (!isFinite(unitPrice) || unitPrice === 0) return;
    items.push({
      name: cleanName,
      quantity: Math.max(1, Math.floor(quantity) || 1),
      unit_price: unitPrice,
    });
  };

  for (const raw of lines) {
    const line = normalizeWhitespace(raw);
    if (!line) continue;
    if (isReceiptNoise(line)) continue;

    const tableMatch =
      line.match(tableLineRegex) ?? line.match(compactTableLineRegex);
    if (tableMatch) {
      addItem(tableMatch[2], parseInt(tableMatch[1], 10), parseMoney(tableMatch[3]));
      continue;
    }

    const numericTableMatch = line.match(numericTableLineRegex);
    if (numericTableMatch) {
      if (options.allowUnnamedRows && hasTableHeader) {
        addItem(
          `Receipt item ${items.length + 1}`,
          parseInt(numericTableMatch[1], 10),
          parseMoney(numericTableMatch[2]),
        );
      }
      continue;
    }

    const qtyNamePriceMatch = line.match(qtyNamePriceRegex);
    if (qtyNamePriceMatch) {
      addItem(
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
    addItem(name, quantity, quantity > 0 ? total / quantity : total);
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
    const unitPrice = parseMoney(lines[i]);
    i += 1;

    if (i < lines.length && isMoneyOnly(lines[i])) {
      i += 1;
    }

    const item = makeParsedItem(name, quantity, unitPrice, options);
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
    const item = makeParsedItem(names[i], quantities[i] ?? 1, prices[i], options);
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
    const item = makeParsedItem(names[i] ?? "", quantities[i] ?? 1, prices[i], {
      ...options,
      allowUnnamedRows: true,
    });
    if (item) items.push(item);
  }

  return items;
};

// ── Main export ───────────────────────────────────────────────────────────────
const isCompleteEnough = (items: ParsedItem[], expectedCount: number) =>
  items.length > 0 && (expectedCount === 0 || items.length >= expectedCount);

export const parseReceiptText = async (
  rawText: string,
  imageBase64?: string,
  imageMimeType: string = "image/jpeg",
): Promise<ParsedReceipt> => {
  let transcript = rawText.trim();

  // 1) Vision OCR → plain text only
  if (imageBase64) {
    try {
      const fromImage = await transcribeImage(imageBase64, imageMimeType);
      if (fromImage) transcript = fromImage;
    } catch (err) {
      console.warn("[ocr] Transcribe failed:", (err as Error).message);
    }
  }

  const regexItems = regexFallback(transcript);
  const looseRegexItems = regexFallback(transcript, { allowUnnamedRows: true });
  const expectedItemCount = Math.max(regexItems.length, looseRegexItems.length);

  // 2) Text AI → JSON structure
  if (transcript) {
    try {
      const parsed = await callText(transcript);
      if (isCompleteEnough(parsed.items, expectedItemCount)) return parsed;
      console.warn(`[ocr] AI returned ${parsed.items.length}/${expectedItemCount} items, trying regex`);
    } catch (err) {
      console.warn("[ocr] AI parse failed, using regex fallback:", (err as Error).message);
    }
  }

  // 3) Regex fallback
  if (regexItems.length > 0) return emptyReceipt(regexItems);
  if (looseRegexItems.length > 0) return emptyReceipt(looseRegexItems);

  console.warn("[ocr] No receipt items detected.");
  return emptyReceipt([]);
};
