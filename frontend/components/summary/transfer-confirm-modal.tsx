"use client";

import { X } from "lucide-react";
import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Transfer } from "@/lib/types";
import { panelStyle } from "./constants";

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
      className="fixed inset-0 z-50 grid place-items-end bg-black/45 px-4 pb-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md" style={{ ...panelStyle, padding: "18px 16px" }}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="label tp-faded mb-1" style={{ fontSize: "11px", margin: 0 }}>
              {t("summary.confirmPayment")}
            </p>
            <h2 className="m-0" style={{ fontSize: "18px" }}>
              {t("summary.markPaid")}?
            </h2>
          </div>
          <button
            type="button"
            className="tp-btn tp-btn-paper cursor-pointer"
            aria-label={t("common.close")}
            onClick={onClose}
            style={{
              minHeight: "36px",
              minWidth: "36px",
              padding: 0,
              justifyContent: "center",
              border: "2px solid var(--ink)",
              boxShadow: "none",
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 px-3 py-3" style={{ background: "var(--paper-shade)" }}>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="tp-soft" style={{ fontSize: "13px" }}>
              {t("paid.amountToPay")}
            </span>
            <strong style={{ fontSize: "22px", color: "var(--accent)" }}>
              {money(transfer.amount)}
            </strong>
          </div>
          <div className="grid gap-1" style={{ fontSize: "13px" }}>
            <div className="flex justify-between gap-3">
              <span className="tp-soft">{t("paid.transferTo")}</span>
              <strong>{fromName}</strong>
            </div>
            <div className="flex justify-between gap-3">
              <span className="tp-soft">→</span>
              <strong>{toName}</strong>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="tp-btn tp-btn-paper cursor-pointer"
            disabled={confirming}
            onClick={onClose}
            style={{
              minHeight: "44px",
              justifyContent: "center",
              border: "2px solid var(--ink)",
              boxShadow: "none",
            }}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="tp-btn cursor-pointer"
            disabled={confirming}
            onClick={() => void onConfirm(transfer)}
            style={{ minHeight: "44px", justifyContent: "center" }}
          >
            {confirming ? t("common.saving") : t("summary.markPaid")}
          </button>
        </div>
      </div>
    </div>
  );
}
