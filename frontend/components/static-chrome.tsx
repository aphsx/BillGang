"use client";

import Link from "next/link";
import { Check, Minus, Plus, ScanLine, Share2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function ScanReceiptButton({ billId }: { billId: string }) {
  const { t } = useI18n();
  return (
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
  );
}

export function AddItemBar({
  name,
  quantity,
  price,
  saving = false,
  onName,
  onQuantity,
  onPrice,
  onSubmit,
}: {
  name: string;
  quantity: string;
  price: string;
  saving?: boolean;
  onName: (value: string) => void;
  onQuantity: (value: string) => void;
  onPrice: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  const { t } = useI18n();
  return (
    <form
      onSubmit={onSubmit}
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
          value={name}
          onChange={(e) => onName(e.target.value)}
          placeholder={t("items.itemNamePlaceholder")}
          style={{ minHeight: "44px" }}
        />
        <div className="mb-2 grid grid-cols-2 gap-2">
          <div className="flex min-w-0 items-center border-2 border-[var(--ink)] bg-[var(--paper)]">
            <button
              type="button"
              className="m-1 grid h-8 w-8 flex-none place-items-center border-0 bg-[var(--paper-shade)] cursor-pointer"
              onClick={() => onQuantity(String(Math.max(1, Number(quantity) - 1)))}
            >
              <Minus size={15} />
            </button>
            <input
              className="tp-input min-w-0 border-0 text-center shadow-none"
              id="quantity"
              data-testid="item-quantity"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => onQuantity(e.target.value)}
              style={{ minHeight: "40px", padding: "0 4px" }}
            />
            <button
              type="button"
              className="m-1 grid h-8 w-8 flex-none place-items-center border-0 bg-[var(--paper-shade)] cursor-pointer"
              onClick={() => onQuantity(String(Number(quantity) + 1))}
            >
              <Plus size={15} />
            </button>
          </div>
          <input
            id="price"
            data-testid="item-price"
            className="tp-input"
            type="number"
            step=".01"
            value={price}
            onChange={(e) => onPrice(e.target.value)}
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
  );
}

export function SummaryExitBar({
  shareDisabled = false,
  onShare,
}: {
  shareDisabled?: boolean;
  onShare?: () => void;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="tp-btn flex-1 cursor-pointer"
          disabled={shareDisabled}
          onClick={onShare}
          style={{
            minHeight: "48px",
            justifyContent: "center",
            fontSize: "14px",
            gap: "8px",
            border: "2px solid var(--ink)",
            boxShadow: "none",
          }}
        >
          <Share2 size={16} />
          {t("summary.shareBill")}
        </button>
        <Link
          href="/"
          className="tp-btn tp-btn-paper inline-flex flex-1 items-center justify-center no-underline cursor-pointer"
          style={{
            minHeight: "48px",
            padding: "0 18px",
            fontSize: "14px",
            gap: "6px",
            border: "2px solid var(--ink)",
            boxShadow: "none",
          }}
        >
          <Check size={16} />
          <span>{locale === "th" ? "เสร็จสิ้น" : "Done"}</span>
        </Link>
      </div>
    </div>
  );
}
