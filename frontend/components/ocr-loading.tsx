"use client";

import { useEffect, useState } from "react";
import { Check, Circle, Loader2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const STEP_MS = 2200;

const STEPS = {
  th: ["กำลังอัปโหลดรูปใบเสร็จ", "กำลังอ่านข้อความบนใบเสร็จ", "กำลังจัดรายการและราคา"],
  en: ["Uploading receipt image", "Reading receipt text", "Organizing items and prices"],
} as const;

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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-50/95 px-4 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-live="polite"
      aria-labelledby="ocr-loading-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-blue-50 text-blue-600">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          </div>
          <h1 id="ocr-loading-title" className="text-base font-semibold text-slate-900">
            {locale === "th" ? "กำลังอ่านใบเสร็จ…" : "Reading receipt…"}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === "th"
              ? "ระบบกำลังดึงรายการอาหารและราคาจากภาพ"
              : "Extracting line items and prices from your photo"}
          </p>
        </div>

        <ol className="m-0 grid list-none gap-2.5 p-0">
          {steps.map((label, index) => {
            const done = index < step;
            const active = index === step;
            return (
              <li
                key={label}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
                  active
                    ? "bg-blue-50 font-medium text-blue-700"
                    : done
                      ? "text-emerald-700"
                      : "text-slate-400"
                }`}
              >
                {done ? (
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : active ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
