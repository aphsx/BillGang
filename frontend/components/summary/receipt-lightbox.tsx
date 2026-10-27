"use client";

import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

interface ReceiptLightboxProps {
  imageUrl: string;
  onClose: () => void;
}

export function ReceiptLightbox({ imageUrl, onClose }: ReceiptLightboxProps) {
  const { t } = useI18n();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t("summary.viewReceipt")}
    >
      <button
        type="button"
        className="tp-btn tp-btn-paper absolute right-4 top-4 cursor-pointer"
        onClick={onClose}
        aria-label={t("common.close")}
        style={{
          minHeight: "40px",
          minWidth: "40px",
          padding: 0,
          justifyContent: "center",
          border: "2px solid var(--ink)",
          boxShadow: "none",
        }}
      >
        <X size={18} />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt="Receipt"
        className="max-h-[85vh] max-w-full border-2 border-[var(--ink)] object-contain"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}
