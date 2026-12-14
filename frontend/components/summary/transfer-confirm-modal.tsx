"use client";

import { X } from "lucide-react";
import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Transfer } from "@/lib/types";

interface TransferConfirmModalProps {
  transfer: Transfer;
  confirming: boolean;
  fromName: string;
  toName: string;
  onConfirm: (transfer: Transfer) => Promise<void>;
  onClose: () => void;
}

export function TransferConfirmModal({
  transfer,
  confirming,
  fromName,
  toName,
  onConfirm,
  onClose,
}: TransferConfirmModalProps) {
  const { t } = useI18n();

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-slate-900/40 px-4 pb-5 backdrop-blur-[1px] sm:place-items-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="m-0 text-xs font-medium text-slate-500">
              {t("summary.confirmPayment")}
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-900">
              {t("summary.markPaid")}?
            </h2>
          </div>
          <button
            type="button"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={t("common.close")}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
          <div className="mb-2.5 flex items-baseline justify-between gap-3">
            <span className="text-xs text-slate-500">{t("paid.amountToPay")}</span>
            <strong className="text-xl font-bold tabular-nums text-blue-600">
              {money(transfer.amount)}
            </strong>
          </div>
          <div className="grid gap-1 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">{t("paid.transferTo")}</span>
              <strong className="font-semibold text-slate-900">{fromName}</strong>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">→</span>
              <strong className="font-semibold text-slate-900">{toName}</strong>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            disabled={confirming}
            onClick={onClose}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            disabled={confirming}
            onClick={() => void onConfirm(transfer)}
          >
            {confirming ? t("common.saving") : t("summary.markPaid")}
          </button>
        </div>
      </div>
    </div>
  );
}
