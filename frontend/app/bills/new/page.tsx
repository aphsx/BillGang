"use client";

import Link from "next/link";
import { Camera, PenLine } from "lucide-react";
import { Protected } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

function NewBillPageContent() {
  const { t, locale, setLocale } = useI18n();

  return (
    <div className="tp-desk min-h-screen">
      <header className="tp-printer sticky top-0 z-40 w-full">
        <div
          className="tp-printer-in mx-auto w-full max-w-md"
          style={{ padding: "12px 16px 14px" }}
        >
          <Link
            href="/"
            className="tp-brand"
            style={{
              color: "var(--on-slot)",
              fontFamily: "var(--font-mono)",
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            ← {t("common.back")}
          </Link>
          <nav className="tp-nav" style={{ gap: "8px" }}>
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-btn tp-btn-paper"
              style={{
                minHeight: "32px",
                padding: "0 10px",
                fontSize: "12px",
                boxShadow: "none",
              }}
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-md flex-col items-center justify-center px-4 py-8">
        <section
          className="tp-slip tp-tear-top tp-tear-bot tp-receipt w-full"
          style={{
            padding: "28px 22px 22px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <div className="flex justify-center mb-3">
            <div
              className="tp-sprite tp-clip-calculating"
              style={{ ["--s" as string]: 1.5 }}
              role="img"
              aria-label={t("newBill.header")}
            />
          </div>
          <div className="receipt-title tp-center" style={{ fontSize: "20px" }}>
            {t("newBill.header")}
          </div>

          <hr className="tp-dash" style={{ margin: "16px 0 18px" }} />

          <Link
            href="/bills/new/scan"
            className="tp-btn w-full no-underline"
            style={{
              minHeight: "auto",
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "14px",
              padding: "16px 18px",
              fontSize: "16px",
              boxShadow: "var(--shadow-btn-sm)",
              textAlign: "left",
            }}
          >
            <Camera size={28} strokeWidth={2.25} className="shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-col gap-1">
              <span style={{ fontWeight: 700 }}>{t("newBill.scanReceipt")}</span>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 400,
                  opacity: 0.85,
                  lineHeight: 1.4,
                }}
              >
                {t("newBill.scanReceiptDesc")}
              </span>
            </span>
          </Link>

          <Link
            href="/bills/new/manual"
            className="tp-btn tp-btn-paper w-full no-underline"
            style={{
              minHeight: "auto",
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "14px",
              padding: "16px 18px",
              marginTop: "12px",
              fontSize: "16px",
              border: "2px solid var(--ink)",
              boxShadow: "none",
              textAlign: "left",
            }}
          >
            <PenLine size={28} strokeWidth={2.25} className="shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-col gap-1">
              <span style={{ fontWeight: 700 }}>{t("newBill.createManually")}</span>
              <span
                className="tp-faded"
                style={{ fontSize: "13px", fontWeight: 400, lineHeight: 1.4 }}
              >
                {t("newBill.createManuallyDesc")}
              </span>
            </span>
          </Link>
        </section>
      </div>
    </div>
  );
}

export default function NewBillPage() {
  return (
    <Protected>
      <NewBillPageContent />
    </Protected>
  );
}
