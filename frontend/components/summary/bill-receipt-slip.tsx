"use client";

import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { BillDetails } from "@/lib/types";

interface BillReceiptSlipProps {
  details: BillDetails;
  subtotal: number;
  vat: number;
  service: number;
  total: number;
  onViewReceipt?: () => void;
}

export function BillReceiptSlip({
  details,
  subtotal,
  vat,
  service,
  total,
  onViewReceipt,
}: BillReceiptSlipProps) {
  const { t } = useI18n();

  return (
    <section className="mb-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex items-center gap-3 border-b border-slate-100 pb-3">
        {details.bill.receipt_image_url && (
          <button
            type="button"
            onClick={onViewReceipt}
            className="h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-0"
            title={t("summary.viewReceipt")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={details.bill.receipt_image_url}
              alt=""
              className="h-full w-full object-cover"
            />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-slate-900">
            {details.bill.name || t("summary.title")}
          </div>
          <div className="text-xs text-slate-500">
            {details.items.length} {t("summary.items")}
          </div>
        </div>
        {details.bill.receipt_image_url && (
          <button
            type="button"
            onClick={onViewReceipt}
            className="shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            {t("summary.viewReceipt")}
          </button>
        )}
      </div>

      <ul className="m-0 grid list-none gap-1 p-0">
        {details.items.length === 0 ? (
          <li className="py-2 text-xs text-slate-400">{t("items.noItemsYet")}</li>
        ) : (
          details.items.map((item) => (
            <li
              key={item.id}
              className="flex items-baseline justify-between gap-3 py-1 text-sm"
            >
              <span className="min-w-0 truncate text-slate-700">
                {item.name}
                <span className="ml-1.5 text-xs text-slate-400">×{item.quantity}</span>
              </span>
              <strong
                className={`shrink-0 font-medium tabular-nums ${
                  item.unit_price < 0 ? "text-blue-600" : "text-slate-900"
                }`}
              >
                {money(item.quantity * item.unit_price)}
              </strong>
            </li>
          ))
        )}
      </ul>

      <div className="mt-3 grid gap-1.5 border-t border-slate-100 pt-3 text-xs">
        {(vat > 0 || service > 0) && (
          <>
            <div className="flex justify-between gap-3 text-slate-500">
              <span>{t("summary.subtotal")}</span>
              <span className="tabular-nums">{money(subtotal)}</span>
            </div>
            {service > 0 && (
              <div className="flex justify-between gap-3 text-slate-500">
                <span>
                  {t("summary.serviceCharge")} ({details.bill.service_charge_pct}%)
                </span>
                <span className="tabular-nums">{money(service)}</span>
              </div>
            )}
            {vat > 0 && (
              <div className="flex justify-between gap-3 text-slate-500">
                <span>
                  {t("summary.vat")} ({details.bill.vat_pct}%
                  {details.bill.charges_included ? ", included" : ""})
                </span>
                <span className="tabular-nums">{money(vat)}</span>
              </div>
            )}
          </>
        )}
        <div className="flex items-baseline justify-between gap-3 pt-1">
          <span className="text-sm font-semibold text-slate-900">{t("summary.total")}</span>
          <strong className="text-lg font-bold tabular-nums text-blue-600">
            {money(total)}
          </strong>
        </div>
      </div>
    </section>
  );
}
