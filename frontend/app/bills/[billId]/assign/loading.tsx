"use client";

import { ArrowRight } from "lucide-react";
import { MascotLoading } from "@/components/mascot-loading";
import { useI18n } from "@/lib/i18n";

export default function Loading() {
  const { t } = useI18n();
  return (
    <>
      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <MascotLoading fullScreen={false} />
      </div>
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto w-full max-w-md px-4 py-3">
          <button
            type="button"
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white opacity-50"
            disabled
          >
            <span>{t("assign.proceedToSummary")}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </>
  );
}
