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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 px-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t("summary.viewReceipt")}
    >
      <button
        type="button"
        className="absolute right-4 top-4 grid h-10 w-10 cursor-pointer place-items-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white"
        onClick={onClose}
        aria-label={t("common.close")}
      >
        <X size={18} />
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt="Receipt"
        className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}
