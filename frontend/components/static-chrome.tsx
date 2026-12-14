"use client";

import Link from "next/link";
import { ArrowRight, Check, Minus, Plus, ScanLine, Share2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function ScanReceiptButton({ billId }: { billId: string }) {
  const { t } = useI18n();
  return (
    <Link
      href={`/bills/${billId}/ocr`}
      className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 no-underline shadow-2xs transition-colors hover:bg-slate-50"
    >
      <ScanLine size={15} className="text-blue-600" />
      <span>{t("newBill.scanReceipt")}</span>
    </Link>
  );
}

export function AddItemBar({
  name,
  quantity,
  price,
  saving = false,
  canContinue = true,
  onName,
  onQuantity,
  onPrice,
  onSubmit,
  onContinue,
}: {
  name: string;
  quantity: string;
  price: string;
  saving?: boolean;
  canContinue?: boolean;
  onName: (value: string) => void;
  onQuantity: (value: string) => void;
  onPrice: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onContinue?: () => void;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto w-full max-w-md px-4 py-3">
        <form onSubmit={onSubmit} className="grid gap-2">
          <input
            id="item"
            data-testid="item-name"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            value={name}
            onChange={(e) => onName(e.target.value)}
            placeholder={t("items.itemNamePlaceholder")}
          />
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-1">
              <button
                type="button"
                className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-md text-slate-600 hover:bg-slate-200/70"
                onClick={() => onQuantity(String(Math.max(1, Number(quantity) - 1)))}
                aria-label="decrease quantity"
              >
                <Minus size={14} />
              </button>
              <input
                className="w-full min-w-0 border-0 bg-transparent text-center text-sm font-semibold tabular-nums text-slate-900 focus:outline-none"
                id="quantity"
                data-testid="item-quantity"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => onQuantity(e.target.value)}
              />
              <button
                type="button"
                className="grid h-8 w-8 flex-none cursor-pointer place-items-center rounded-md text-slate-600 hover:bg-slate-200/70"
                onClick={() => onQuantity(String(Number(quantity) + 1))}
                aria-label="increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>
            <input
              id="price"
              data-testid="item-price"
              className="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              type="number"
              step=".01"
              value={price}
              onChange={(e) => onPrice(e.target.value)}
              placeholder={t("items.price")}
            />
            <button
              type="submit"
              data-testid="add-item"
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-900 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={saving}
            >
              <Plus size={16} />
              <span>{t("items.addItem")}</span>
            </button>
          </div>
        </form>

        {onContinue && (
          <button
            type="button"
            onClick={onContinue}
            disabled={saving || !canContinue}
            className="mt-2.5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>
              {saving
                ? t("common.saving")
                : locale === "th"
                  ? "ถัดไป: แบ่งรายการให้เพื่อน"
                  : "Next: Assign people"}
            </span>
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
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
    <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-md items-center gap-2.5 px-4 py-3">
        <button
          type="button"
          className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={shareDisabled}
          onClick={onShare}
        >
          <Share2 size={16} />
          <span>{t("summary.shareBill")}</span>
        </button>
        <Link
          href="/"
          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-slate-50"
        >
          <Check size={16} />
          <span>{locale === "th" ? "เสร็จสิ้น" : "Done"}</span>
        </Link>
      </div>
    </div>
  );
}
