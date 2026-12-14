"use client";

import Link from "next/link";
import { Camera, ChevronRight, PenLine } from "lucide-react";
import { useI18n } from "@/lib/i18n";

function NewBillPageContent() {
  const { t, locale } = useI18n();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col px-4 py-6">
      <div className="mb-5">
        <h1 className="m-0 text-xl font-bold text-slate-900">{t("newBill.header")}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {locale === "th"
            ? "เลือกวิธีสร้างบิล จากนั้นแบ่งรายการและดูยอดที่ต้องโอนได้ทันที"
            : "Choose how to start your bill. You can add or edit items anytime."}
        </p>
      </div>

      <div className="grid gap-3">
        <Link
          href="/bills/new/scan"
          className="group flex items-center gap-4 rounded-2xl border border-blue-200 bg-white p-4 text-left no-underline shadow-2xs transition-all hover:border-blue-400 hover:shadow-xs"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-600 text-white">
            <Camera size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="text-base font-semibold text-slate-900">
                {t("newBill.scanReceipt")}
              </span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {locale === "th" ? "แนะนำ" : "Fastest"}
              </span>
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
              {t("newBill.scanReceiptDesc")}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-slate-400 group-hover:text-blue-600" />
        </Link>

        <Link
          href="/bills/new/manual"
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left no-underline shadow-2xs transition-all hover:border-slate-300 hover:shadow-xs"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">
            <PenLine size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-slate-900">
              {t("newBill.createManually")}
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
              {t("newBill.createManuallyDesc")}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-slate-400 group-hover:text-slate-600" />
        </Link>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {locale === "th" ? "ขั้นตอนการหารบิล" : "How it works"}
        </div>
        <ol className="m-0 mt-2.5 grid list-none gap-2 p-0 text-sm text-slate-600">
          <li className="flex items-center gap-2.5">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
              1
            </span>
            <span>
              {locale === "th" ? "เพิ่มหรือสแกนรายการอาหารและราคา" : "Scan or enter your receipt items"}
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
              2
            </span>
            <span>
              {locale === "th" ? "เลือกคนจ่ายและแตะเลือกรายการของแต่ละคน" : "Pick who paid and tap who had what"}
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
              3
            </span>
            <span>
              {locale === "th" ? "ดูยอดสรุปและแชร์พร้อมเพย์ให้เพื่อนโอน" : "View totals and share PromptPay to settle up"}
            </span>
          </li>
        </ol>
      </div>
    </main>
  );
}

export default function NewBillPage() {
  return <NewBillPageContent />;
}
