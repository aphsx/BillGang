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
    <div
      className="tp-slip tp-tear-bot mb-8"
      style={{
        padding: "14px",
        filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
      }}
    >
      <div className="mb-3 flex items-center gap-3 border-b border-dashed border-[var(--rule)] pb-3">
        {details.bill.receipt_image_url && (
          <button
            type="button"
            onClick={onViewReceipt}
            className="h-11 w-11 shrink-0 cursor-pointer overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper-shade)] p-0"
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
          <div className="truncate font-bold" style={{ fontSize: "15px" }}>
            {details.bill.name || t("summary.title")}
          </div>
          <div className="tp-faded" style={{ fontSize: "12px" }}>
            {details.items.length} {t("summary.items")} ·{" "}
            {details.bill.status === "settled" ? t("home.settled") : t("home.active")}
          </div>
        </div>
      </div>

      <ul className="m-0 grid list-none gap-0 p-0">
        {details.items.length === 0 ? (
          <li className="tp-faded py-2" style={{ fontSize: "13px" }}>
            {t("items.noItemsYet")}
          </li>
        ) : (
          details.items.map((item) => (
            <li
              key={item.id}
              className="flex items-baseline justify-between gap-3 py-1.5"
              style={{ fontSize: "13px" }}
            >
              <span className="min-w-0 truncate">
                {item.name}
                <span className="tp-faded ml-1">×{item.quantity}</span>
              </span>
              <strong
                className="shrink-0 tabular-nums"
                style={{ color: item.unit_price < 0 ? "var(--accent)" : undefined }}
              >
                {money(item.quantity * item.unit_price)}
              </strong>
            </li>
          ))
        )}
      </ul>

      <div
        className="mt-2 grid gap-1 border-t-2 border-dashed border-[var(--ink)] pt-2"
        style={{ fontSize: "13px" }}
      >
        {(vat > 0 || service > 0) && (
          <>
            <div className="tp-soft flex justify-between gap-3">
              <span>{t("summary.subtotal")}</span>
              <span>{money(subtotal)}</span>
            </div>
            {service > 0 && (
              <div className="tp-soft flex justify-between gap-3">
                <span>
                  {t("summary.serviceCharge")} ({details.bill.service_charge_pct}%)
                </span>
                <span>{money(service)}</span>
              </div>
            )}
            {vat > 0 && (
              <div className="tp-soft flex justify-between gap-3">
                <span>
                  {t("summary.vat")} ({details.bill.vat_pct}%
                  {details.bill.charges_included ? ", included" : ""})
                </span>
                <span>{money(vat)}</span>
              </div>
            )}
          </>
        )}
        <div className="flex items-baseline justify-between gap-3 pt-1">
          <span className="font-bold">{t("summary.total")}</span>
          <strong style={{ fontSize: "20px", color: "var(--accent)" }}>{money(total)}</strong>
        </div>
      </div>
    </div>
  );
}
