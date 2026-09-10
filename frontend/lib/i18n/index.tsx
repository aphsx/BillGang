"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Locale, TranslationDictionary } from "./types";
import { en } from "./locales/en";
import { th } from "./locales/th";

interface I18nContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
  formatDate: (date: string | Date) => string;
  formatMembers: (count: number) => string;
}

const dictionaries: Record<Locale, TranslationDictionary> = { en, th };

const I18nContext = createContext<I18nContextType | null>(null);

const STORAGE_KEY = "billgang_locale";

function getInitialLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "th" || saved === "en") return saved;

    const navLang = (navigator.languages && navigator.languages[0]) || navigator.language || "";
    if (navLang.toLowerCase().startsWith("th")) {
      return "th";
    }
  } catch {
    // Ignore storage / navigator errors
  }
  return "en";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const initial = getInitialLocale();
    setLocaleState(initial);
    document.documentElement.lang = initial;
  }, []);

  const setLocale = (newLocale: Locale) => {
    setLocaleState(newLocale);
    try {
      window.localStorage.setItem(STORAGE_KEY, newLocale);
      document.documentElement.lang = newLocale;
    } catch {
      // Ignore storage error
    }
  };

  const currentDictionary = useMemo(() => {
    return dictionaries[locale] || dictionaries.en;
  }, [locale]);

  const t = useMemo(() => {
    return (path: string, params?: Record<string, string | number>): string => {
      const parts = path.split(".");
      let current: unknown = currentDictionary;
      for (const part of parts) {
        if (current && typeof current === "object" && part in current) {
          current = (current as Record<string, unknown>)[part];
        } else {
          // Fallback to English dictionary if key is missing
          let fallback: unknown = dictionaries.en;
          for (const fallbackPart of parts) {
            if (fallback && typeof fallback === "object" && fallbackPart in fallback) {
              fallback = (fallback as Record<string, unknown>)[fallbackPart];
            } else {
              fallback = undefined;
              break;
            }
          }
          current = fallback;
          break;
        }
      }

      if (typeof current !== "string") {
        return path;
      }

      if (!params) return current;

      let result = current;
      for (const [key, value] of Object.entries(params)) {
        result = result.replace(new RegExp(`\\{${key}\\}`, "g"), String(value));
      }
      return result;
    };
  }, [currentDictionary]);

  const formatDate = useMemo(() => {
    return (date: string | Date): string => {
      try {
        const d = typeof date === "string" ? new Date(date) : date;
        return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-US", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }).format(d);
      } catch {
        return String(date);
      }
    };
  }, [locale]);

  const formatMembers = useMemo(() => {
    return (count: number): string => {
      if (locale === "th") {
        return `${count} คน`;
      }
      return count === 1 ? "1 member" : `${count} members`;
    };
  }, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t, formatDate, formatMembers }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextType {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
