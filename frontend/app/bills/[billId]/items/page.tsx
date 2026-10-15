"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Minus, Plus, ScanLine, Trash2 } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api, money } from "@/lib/api";
import type { BillDetails, BillItem } from "@/lib/types";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";

const OCR_LOADING_STEPS = [
  "Uploading receipt image",
  "Reading Thai text",
  "Organizing items and prices",
];
const OCR_MAX_WAIT_MS = 90_000;
const OCR_DRAFT_KEY = (billId: string) => `billgang:ocr-draft:${billId}`;

type OcrDraft = {
  bill: {
    name: string;
    date: string;
    receipt_total?: number;
    charges_included: boolean;
    vat_pct: number;
    service_charge_pct: number;
  };
  items: { name: string; quantity: number; unit_price: number }[];
};

function ItemsPageContent() {
  const { billId } = useParams<{ billId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale, setLocale } = useI18n();
  const ocrState = searchParams.get("ocr");
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [form, setForm] = useState({ name: "", quantity: "1", price: "" });
  const [draftItems, setDraftItems] = useState<BillItem[]>([]);
  const [draftBill, setDraftBill] = useState<OcrDraft["bill"] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(ocrState === "processing");
  const [ocrStep, setOcrStep] = useState(0);

  const load = useCallback(async () => {
    try {
      const nextDetails = await api.bill(billId);
      setDetails(nextDetails);
      const hasItems = nextDetails.items.length > 0;
      if (hasItems) setOcrLoading(false);
      return hasItems;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this bill");
      return false;
    }
  }, [billId]);

  useEffect(() => {
    setOcrLoading(ocrState === "processing");
    if (ocrState === "failed") {
      setError("Could not read the receipt. You can add items manually.");
    }
    if (ocrState !== "processing") {
      void load();
      return;
    }

    const startedAt = Date.now();
    let pollInFlight = false;
    const stopPolling = (interval: number) => window.clearInterval(interval);
    const poll = () => {
      if (pollInFlight) return;
      if (Date.now() - startedAt >= OCR_MAX_WAIT_MS) {
        stopPolling(interval);
        setOcrLoading(false);
        setError("Receipt reading timed out. You can retry the scan.");
        router.replace(`/bills/${billId}/items?ocr=failed`);
        return;
      }
      pollInFlight = true;
      void load()
        .then((hasItems) => {
          if (hasItems) stopPolling(interval);
        })
        .finally(() => {
          pollInFlight = false;
        });
    };

    const interval = window.setInterval(poll, 1200);
    poll();
    return () => stopPolling(interval);
  }, [billId, load, ocrState, router]);

  useEffect(() => {
    if (ocrState !== "review") return;
    const rawDraft = window.sessionStorage.getItem(OCR_DRAFT_KEY(billId));
    if (!rawDraft) {
      setError("OCR draft was not found. You can add items manually.");
      return;
    }
    try {
      const draft = JSON.parse(rawDraft) as OcrDraft;
      setDraftBill(draft.bill);
      setDraftItems(
        draft.items.map((item, index) => ({
          ...item,
          id: `pending-ocr-${index}`,
          bill_id: billId,
        })),
      );
    } catch {
      setError("OCR draft could not be loaded. You can add items manually.");
    }
  }, [billId, ocrState]);

  useEffect(() => {
    if (ocrState !== "processing" || !ocrLoading) return;
    setOcrStep(0);
    const timers = OCR_LOADING_STEPS.slice(1).map((_, index) =>
      window.setTimeout(() => setOcrStep(index + 1), (index + 1) * 2200),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [ocrLoading, ocrState]);

  function addItem(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.price) {
      setError("Enter an item name and price");
      return;
    }
    const optimistic: BillItem = {
      id: `pending-${Date.now()}`,
      bill_id: billId,
      name: form.name,
      quantity: Number(form.quantity),
      unit_price: Number(form.price),
    };
    setDraftItems((current) => [...current, optimistic]);
    setForm({ name: "", quantity: "1", price: "" });
  }

  async function finishItems() {
    if (draftItems.length === 0 && ocrState !== "review") {
      router.push(`/bills/${billId}/assign`);
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (ocrState === "review") {
        if (!draftBill) throw new Error("OCR draft is still loading. Please try again.");
        await api.finalizeBill(billId, {
          ...draftBill,
          items: draftItems.map(({ name, quantity, unit_price }) => ({
            name,
            quantity,
            unit_price,
          })),
        });
        window.sessionStorage.removeItem(OCR_DRAFT_KEY(billId));
      } else {
        await api.addItem(billId, {
          items: draftItems.map(({ name, quantity, unit_price }) => ({
            name,
            quantity,
            unit_price,
          })),
        });
      }
      router.push(`/bills/${billId}/assign`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save items");
      setSaving(false);
    }
  }

  async function remove(item: BillItem) {
    setDetails(
      (current) =>
        current && {
          ...current,
          items: current.items.filter((row) => row.id !== item.id),
        },
    );
    if (item.id.startsWith("pending-")) {
      setDraftItems((current) => current.filter((row) => row.id !== item.id));
      return;
    }
    try {
      await api.deleteItem(billId, item.id);
    } catch (err) {
      await load();
      setError(err instanceof Error ? err.message : "Could not remove item");
    }
  }

  function changeQuantity(item: BillItem, quantity: number) {
    setDetails(
      (current) =>
        current && {
          ...current,
          items: current.items.map((row) =>
            row.id === item.id ? { ...row, quantity } : row,
          ),
        },
    );
    if (item.id.startsWith("pending-")) {
      setDraftItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, quantity } : row)),
      );
      return;
    }
    void api
      .updateItem(billId, item.id, { quantity })
      .then(load)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not update item"),
      );
  }

  if (!details) {
    return (
      <div className="tp-desk grid min-h-screen place-items-center">
        <div
          className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--rule)] border-t-[var(--accent)]"
          aria-label="loading"
        />
      </div>
    );
  }

  const displayedItems = [...details.items, ...draftItems];
  const reviewingOcr = ocrState === "review";
  const waitingForOcr = ocrState === "processing" && ocrLoading;
  const canFinish = !waitingForOcr && (!reviewingOcr || draftBill);

  if (waitingForOcr) {
    return (
      <div className="tp-desk flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-4">
        <div
          className="tp-sprite tp-clip-scanning-items"
          role="img"
          aria-label="Reading receipt"
        />
        <p className="label tp-faded tp-wait-text" style={{ fontSize: "15px", margin: 0 }}>
          {t("auth.pleaseWait")}
        </p>
        <div className="mt-2 grid w-full max-w-xs gap-1">
          {OCR_LOADING_STEPS.map((step, index) => (
            <div
              key={step}
              className="tp-faded"
              style={{
                fontSize: "13px",
                fontWeight: index === ocrStep ? 700 : 400,
                color: index === ocrStep ? "var(--accent)" : undefined,
              }}
            >
              {index === ocrStep ? "● " : "○ "}
              {step}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="tp-desk min-h-screen">
      <header className="tp-printer sticky top-0 z-40 w-full">
        <div
          className="tp-printer-in mx-auto w-full max-w-md"
          style={{ padding: "12px 16px 14px" }}
        >
          <Link
            href="/"
            className="tp-brand"
            style={{
              color: "var(--on-slot)",
              fontFamily: "var(--font-mono)",
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            ← {t("common.back")}
          </Link>
          <nav className="tp-nav" style={{ gap: "8px" }} aria-label="main">
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-btn tp-btn-paper"
              style={{
                minHeight: "32px",
                padding: "0 10px",
                fontSize: "12px",
                boxShadow: "none",
              }}
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
            {canFinish && (
              <button
                type="button"
                className="tp-btn tp-btn-paper"
                disabled={saving}
                onClick={() => void finishItems()}
                style={{
                  minHeight: "32px",
                  padding: "0 12px",
                  fontSize: "12px",
                  boxShadow: "none",
                }}
              >
                {saving ? t("common.saving") : t("common.done")}
              </button>
            )}
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-md px-4 pb-72 pt-4">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
            <div
              className="receipt-title truncate"
              style={{ fontWeight: 700, WebkitTextStroke: "0.35px currentColor" }}
            >
              {details.bill.name}
            </div>
            <Link
              href={`/bills/${billId}/ocr`}
              className="tp-btn tp-btn-paper inline-flex w-fit no-underline"
              style={{
                minHeight: "40px",
                padding: "0 14px",
                fontSize: "14px",
                border: "2px solid var(--ink)",
                boxShadow: "none",
                gap: "8px",
              }}
            >
              <ScanLine size={16} />
              {t("newBill.scanReceipt")}
            </Link>
          </div>
          <div
            className="tp-sprite tp-clip-adding-up shrink-0"
            style={{ ["--s" as string]: 1.1 }}
            role="img"
            aria-hidden="true"
          />
        </div>

        {error && (
          <div className="tp-alert tp-alert-error mb-3" role="alert">
            {error}
          </div>
        )}

        {displayedItems.length === 0 ? (
          <div
            className="tp-slip tp-tear-bot tp-center"
            style={{
              padding: "28px 20px",
              filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
            }}
          >
            <p className="body" style={{ margin: "0 0 12px" }}>
              {t("items.noItemsYet")}
            </p>
            <Link
              href={`/bills/${billId}/ocr`}
              className="tp-btn inline-flex no-underline"
              style={{
                minHeight: "44px",
                padding: "0 18px",
                fontSize: "14px",
                gap: "8px",
              }}
            >
              <ScanLine size={16} />
              {t("newBill.scanReceipt")}
            </Link>
          </div>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {displayedItems.map((item) => (
              <li key={item.id}>
                <article
                  className="tp-slip tp-tear-bot w-full"
                  style={{
                    padding: "12px 14px",
                    filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate font-bold"
                        style={{ fontSize: "15px", lineHeight: 1.3 }}
                      >
                        {item.name}
                      </div>
                      <div className="tp-soft" style={{ fontSize: "12px" }}>
                        {money(item.unit_price)} ·{" "}
                        <span className="tp-num font-bold text-[var(--ink)]">
                          {money(item.quantity * item.unit_price)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                        onClick={() =>
                          changeQuantity(item, Math.max(1, item.quantity - 1))
                        }
                        aria-label="decrease"
                      >
                        <Minus size={15} />
                      </button>
                      <span
                        className="tp-num min-w-6 text-center"
                        style={{ fontSize: "14px" }}
                      >
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                        onClick={() => changeQuantity(item, item.quantity + 1)}
                        aria-label="increase"
                      >
                        <Plus size={15} />
                      </button>
                      <button
                        type="button"
                        className="grid h-8 w-8 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer text-red-600"
                        onClick={() => void remove(item)}
                        aria-label={t("items.deleteItem")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        onSubmit={addItem}
        className="fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2"
      >
        <div
          className="tp-slip tp-tear-bot"
          style={{
            padding: "12px 12px 10px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <input
            id="item"
            data-testid="item-name"
            className="tp-input mb-2"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={t("items.itemNamePlaceholder")}
            style={{ minHeight: "44px" }}
          />
          <div className="mb-2 grid grid-cols-2 gap-2">
            <div className="flex min-w-0 items-center border-2 border-[var(--ink)] bg-[var(--paper)]">
              <button
                type="button"
                className="m-1 grid h-8 w-8 flex-none place-items-center border-0 bg-[var(--paper-shade)] cursor-pointer"
                onClick={() =>
                  setForm({
                    ...form,
                    quantity: String(Math.max(1, Number(form.quantity) - 1)),
                  })
                }
              >
                <Minus size={15} />
              </button>
              <input
                className="tp-input min-w-0 border-0 text-center shadow-none"
                id="quantity"
                data-testid="item-quantity"
                type="number"
                min="1"
                value={form.quantity}
                onChange={(e) =>
                  setForm({ ...form, quantity: e.target.value })
                }
                style={{ minHeight: "40px", padding: "0 4px" }}
              />
              <button
                type="button"
                className="m-1 grid h-8 w-8 flex-none place-items-center border-0 bg-[var(--paper-shade)] cursor-pointer"
                onClick={() =>
                  setForm({
                    ...form,
                    quantity: String(Number(form.quantity) + 1),
                  })
                }
              >
                <Plus size={15} />
              </button>
            </div>
            <input
              id="price"
              data-testid="item-price"
              className="tp-input"
              type="number"
              min="0"
              step=".01"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder={t("items.price")}
              style={{ minHeight: "44px" }}
            />
          </div>
          <button
            type="submit"
            data-testid="add-item"
            className="tp-btn w-full"
            disabled={saving}
            style={{
              minHeight: "48px",
              justifyContent: "center",
              fontSize: "15px",
              gap: "8px",
            }}
          >
            <Plus size={17} />
            {t("items.addItem")}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ItemsPage() {
  return (
    <Protected>
      <ItemsPageContent />
    </Protected>
  );
}
