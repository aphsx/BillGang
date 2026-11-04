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

const ACCENT = "#c45c26";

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
      className="tp-slip tp-tear-bot w-full max-w-[310px] text-left sm:max-w-[330px]"
      style={{
        padding: "18px 16px",
        filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
      }}
    >
      <div
        className="flex items-center justify-between pb-2"
        style={{ borderBottom: "1px dashed var(--rule)", fontSize: "11px" }}
      >
        <span style={{ fontWeight: 700, letterSpacing: "0.14em" }}>BILLGANG</span>
        <span className="tp-faded">{billDate}</span>
      </div>

      <div
        className="flex items-center justify-between gap-3 py-2.5"
        style={{ borderBottom: "1px dashed var(--rule)" }}
      >
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate font-bold" style={{ fontSize: "16px", lineHeight: 1.2 }}>
            {details.bill.name}
          </h3>
          <div
            className="mt-1 font-bold tabular-nums"
            style={{ fontSize: "20px", color: ACCENT }}
          >
            {money(total)}
          </div>
        </div>
        {activeImage && !imageError && (
          <div
            className="h-12 w-12 shrink-0 overflow-hidden"
            style={{ border: "1px solid var(--ink)", background: "var(--paper-shade)" }}
          >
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

      <div className="py-2">
        <div
          className="tp-faded flex items-center justify-between pb-1"
          style={{ fontSize: "10px", fontWeight: 700 }}
        >
          <span>ใครจ่ายเท่าไหร่</span>
          <span>ยอดที่ต้องโอน</span>
        </div>
        <div className="space-y-0.5">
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
                className="flex items-center justify-between py-0.5"
                style={{ fontSize: "13px", lineHeight: "1.3" }}
              >
                <div className="flex min-w-0 items-center gap-1.5 pr-2">
                  <span className="truncate font-medium">{name}</span>
                  {isPayer && (
                    <span
                      className="shrink-0 px-1.5 py-0.5"
                      style={{ fontSize: "9px", background: "var(--paper-shade)" }}
                    >
                      ผู้จ่าย
                    </span>
                  )}
                  {isConfirmed && !isPayer && (
                    <span className="tp-faded shrink-0" style={{ fontSize: "9px" }}>
                      โอนแล้ว
                    </span>
                  )}
                </div>
                <span className="shrink-0 font-bold tabular-nums">{money(person.owed)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {(vat > 0 || service > 0) && (
        <div
          className="tp-soft space-y-0.5 pb-1 pt-2"
          style={{ fontSize: "10px", borderTop: "1px dashed var(--rule)" }}
        >
          <div className="flex justify-between">
            <span>ยอดอาหาร</span>
            <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>
              {money(subtotal)}
            </span>
          </div>
          {service > 0 && (
            <div className="flex justify-between">
              <span>Service Charge ({details.bill.service_charge_pct}%)</span>
              <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>
                {money(service)}
              </span>
            </div>
          )}
          {vat > 0 && (
            <div className="flex justify-between">
              <span>VAT ({details.bill.vat_pct}%)</span>
              <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>
                {money(vat)}
              </span>
            </div>
          )}
        </div>
      )}

      <div
        className="mt-2.5 pt-2"
        style={{ borderTop: "1px dashed var(--rule)", fontSize: "12px" }}
      >
        {payerPromptPay ? (
          <div className="flex items-baseline justify-between">
            <span className="tp-faded">พร้อมเพย์ ({payerName})</span>
            <span className="font-mono font-bold tabular-nums">
              {formatPromptPay(payerPromptPay)}
            </span>
          </div>
        ) : (
          <div className="flex items-baseline justify-between">
            <span className="tp-faded">โอนเงินให้</span>
            <span className="font-semibold">{payerName}</span>
          </div>
        )}
      </div>

      <div className="mt-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          crossOrigin="anonymous"
          src="/thermal/mascot-result-ready.png"
          alt="BillGang Mascot"
          className="tp-px mx-auto mb-1"
          width={48}
          height={48}
          style={{ width: "48px", height: "48px", imageRendering: "pixelated" }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/thermal/assets/barcode.png"
          alt="Barcode"
          className="tp-px mx-auto"
          width={140}
          height={28}
          style={{ width: "140px", height: "28px", objectFit: "contain" }}
        />
        <div
          className="tp-faded mt-1.5 font-mono"
          style={{ fontSize: "9px", letterSpacing: "0.1em" }}
        >
          THANK YOU · จ่ายแฟร์ เพื่อนอยู่ครบ
        </div>
      </div>
    </div>
  );
}
