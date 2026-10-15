"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

const STEP_MS = 2200;

const STEPS = {
  th: ["กำลังอัปโหลดรูปใบเสร็จ", "กำลังอ่านข้อความบนใบเสร็จ", "กำลังจัดรายการและราคา"],
  en: ["Uploading receipt image", "Reading receipt text", "Organizing items and prices"],
} as const;

/** Full-screen OCR waiting state: penguin mascot scanning on a printed slip. */
export function OcrLoading() {
  const { locale } = useI18n();
  const steps = STEPS[locale === "th" ? "th" : "en"];
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timers = steps.slice(1).map((_, index) =>
      window.setTimeout(() => setStep(index + 1), (index + 1) * STEP_MS),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [steps]);

  return (
    <main
      className="tp-desk fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 px-4"
      role="alertdialog"
      aria-modal="true"
      aria-live="polite"
      aria-labelledby="ocr-loading-title"
    >
      <figure className="tp-slip tp-tear-bot tp-photo w-full max-w-[320px]">
        <div
          className="tp-sprite tp-s3 tp-clip-scanning-items"
          role="img"
          aria-label={locale === "th" ? "เพนกวินสแกนใบเสร็จ" : "Penguin scanning the receipt"}
        />
        <figcaption>
          <span id="ocr-loading-title" className="tp-wait-text font-bold">
            {locale === "th" ? "กำลังอ่านใบเสร็จ..." : "Reading receipt..."}
          </span>
        </figcaption>
      </figure>

      <div className="grid w-full max-w-[320px] gap-1.5">
        {steps.map((label, index) => (
          <div
            key={label}
            className={index === step ? "" : "tp-faded"}
            style={{
              fontSize: "13px",
              fontFamily: "var(--font-mono)",
              fontWeight: index === step ? 700 : 400,
              color: index === step ? "var(--accent)" : undefined,
            }}
          >
            {index < step ? "✓ " : index === step ? "● " : "○ "}
            {label}
          </div>
        ))}
      </div>
    </main>
  );
}
