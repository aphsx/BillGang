"use client";

import { MascotLoading } from "@/components/mascot-loading";
import { useI18n } from "@/lib/i18n";

export default function Loading() {
  const { t } = useI18n();
  return (
    <>
      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <MascotLoading fullScreen={false} />
      </div>
      <div className="fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2">
        <button
          type="button"
          className="tp-btn"
          disabled
          style={{
            width: "100%",
            minHeight: "48px",
            justifyContent: "center",
            fontSize: "14px",
          }}
        >
          {t("assign.proceedToSummary")}
        </button>
      </div>
    </>
  );
}
