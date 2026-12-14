"use client";

import type { RefObject } from "react";
import { money } from "@/lib/api";
import { formatPromptPay } from "@/lib/share-utils";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";

interface SlipSharePreviewProps {
  refObject: RefObject<HTMLDivElement | null>;
  details: BillDetails;
  debts: DebtSummary;
  payments: Payment[];
  subtotal: number;
  vat: number;
  service: number;
  total: number;
  billDate: string;
  payerId: string;
  payerName: string;
  payerPromptPay?: string | null;
  activeImage?: string | null;
  imageError: boolean;
  onImageError: () => void;
}

export function SlipSharePreview({
  refObject,
  details,
  debts,
  payments,
  subtotal,
  vat,
  service,
  total,
  billDate,
  payerId,
  payerName,
  payerPromptPay,
  activeImage,
  imageError,
  onImageError,
}: SlipSharePreviewProps) {
  return (
    <div
      ref={refObject}
      className="w-full max-w-[320px] rounded-2xl border border-slate-200 bg-white p-5 text-left text-slate-900 shadow-sm sm:max-w-[340px]"
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
        <span className="font-bold tracking-tight text-blue-600">BillGang</span>
        <span className="text-slate-400">{billDate}</span>
      </div>

      <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-base font-bold text-slate-900">
            {details.bill.name}
          </h3>
          <div className="mt-1 text-xl font-bold tabular-nums text-blue-600">
            {money(total)}
          </div>
        </div>
        {activeImage && !imageError && (
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              crossOrigin="anonymous"
              src={activeImage}
              alt="Receipt"
              className="h-full w-full object-cover"
              onError={onImageError}
            />
          </div>
        )}
      </div>

      <div className="py-3">
        <div className="flex items-center justify-between pb-1.5 text-[11px] font-semibold text-slate-400">
          <span>ใครจ่ายเท่าไหร่</span>
          <span>ยอดที่ต้องโอน</span>
        </div>
        <div className="space-y-1">
          {debts.per_person.map((person) => {
            const isPayer = person.user_id === payerId;
            const isConfirmed = payments.some(
              (p) =>
                p.from_user_id === person.user_id &&
                p.to_user_id === payerId &&
                p.status === "confirmed",
            );
            const email = person.user?.email?.endsWith("@billgang.local") ? "" : person.user?.email;
            const name = person.user?.display_name || email || "สมาชิก";
            return (
              <div
                key={person.user_id}
                className="flex items-center justify-between py-0.5 text-sm"
              >
                <div className="flex min-w-0 items-center gap-1.5 pr-2">
                  <span className="truncate font-medium text-slate-800">{name}</span>
                  {isPayer && (
                    <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                      ผู้จ่าย
                    </span>
                  )}
                  {isConfirmed && !isPayer && (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                      โอนแล้ว
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                  {money(person.owed)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {(vat > 0 || service > 0) && (
        <div className="space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <div className="flex justify-between">
            <span>ยอดอาหาร</span>
            <span className="font-medium tabular-nums text-slate-800">{money(subtotal)}</span>
          </div>
          {service > 0 && (
            <div className="flex justify-between">
              <span>Service Charge ({details.bill.service_charge_pct}%)</span>
              <span className="font-medium tabular-nums text-slate-800">{money(service)}</span>
            </div>
          )}
          {vat > 0 && (
            <div className="flex justify-between">
              <span>VAT ({details.bill.vat_pct}%)</span>
              <span className="font-medium tabular-nums text-slate-800">{money(vat)}</span>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs">
        {payerPromptPay ? (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-slate-500">พร้อมเพย์ ({payerName})</span>
            <span className="font-semibold tabular-nums text-slate-900">
              {formatPromptPay(payerPromptPay)}
            </span>
          </div>
        ) : (
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-slate-500">โอนเงินให้</span>
            <span className="font-semibold text-slate-900">{payerName}</span>
          </div>
        )}
      </div>

      <div className="mt-3 text-center text-[11px] text-slate-400">
        BillGang · จ่ายแฟร์ เพื่อนอยู่ครบ
      </div>
    </div>
  );
}
