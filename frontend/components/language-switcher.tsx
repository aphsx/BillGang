"use client";

import { useI18n } from "@/lib/i18n";

interface LanguageSwitcherProps {
  variant?: "pill" | "select" | "compact";
  className?: string;
}

export function LanguageSwitcher({ variant = "pill", className = "" }: LanguageSwitcherProps) {
  const { locale, setLocale } = useI18n();

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={() => setLocale(locale === "th" ? "en" : "th")}
        className={`inline-flex items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-bold text-slate-700 shadow-xs transition-colors hover:border-blue hover:text-blue ${className}`.trim()}
        aria-label="Toggle language"
        title={locale === "th" ? "Switch to English" : "เปลี่ยนเป็นภาษาไทย"}
      >
        <span className={locale === "th" ? "text-blue font-extrabold" : "text-slate-400"}>TH</span>
        <span className="text-slate-300">/</span>
        <span className={locale === "en" ? "text-blue font-extrabold" : "text-slate-400"}>EN</span>
      </button>
    );
  }

  if (variant === "select") {
    return (
      <div className={`flex items-center gap-1.5 rounded-2xl border border-line bg-slate-50 p-1 ${className}`.trim()}>
        <button
          type="button"
          onClick={() => setLocale("th")}
          className={`flex-1 rounded-xl py-2 text-center text-sm font-bold transition-all ${
            locale === "th"
              ? "bg-white text-blue shadow-xs"
              : "text-slate-500 hover:text-ink"
          }`}
        >
          🇹🇭 ภาษาไทย
        </button>
        <button
          type="button"
          onClick={() => setLocale("en")}
          className={`flex-1 rounded-xl py-2 text-center text-sm font-bold transition-all ${
            locale === "en"
              ? "bg-white text-blue shadow-xs"
              : "text-slate-500 hover:text-ink"
          }`}
        >
          🇺🇸 English
        </button>
      </div>
    );
  }

  // Default: segmented pill
  return (
    <div
      className={`inline-flex items-center rounded-full border border-line bg-slate-100 p-0.5 text-xs font-bold shadow-xs ${className}`.trim()}
      role="group"
      aria-label="Language selection"
    >
      <button
        type="button"
        onClick={() => setLocale("th")}
        className={`rounded-full px-2.5 py-1 transition-all ${
          locale === "th"
            ? "bg-blue text-white shadow-xs"
            : "text-slate-500 hover:text-ink"
        }`}
        aria-pressed={locale === "th"}
      >
        TH
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`rounded-full px-2.5 py-1 transition-all ${
          locale === "en"
            ? "bg-blue text-white shadow-xs"
            : "text-slate-500 hover:text-ink"
        }`}
        aria-pressed={locale === "en"}
      >
        EN
      </button>
    </div>
  );
}
