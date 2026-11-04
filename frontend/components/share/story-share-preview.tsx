"use client";

import type { RefObject } from "react";
import { money } from "@/lib/api";
import { formatPromptPay } from "@/lib/share-utils";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";

interface StorySharePreviewProps {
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
const INK = "#23211e";
const PAPER = "#fbfaf6";
const PAPER_SHADE = "#efece4";

export function StorySharePreview({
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
}: StorySharePreviewProps) {
  return (
    <div
      ref={refObject}
      className="tp-slip tp-tear-bot w-full max-w-[310px] text-left sm:max-w-[330px]"
      style={{
        padding: "18px 16px",
        filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
      }}
    >
      {/* Header: Brand & Date */}
      <div
        className="flex items-center justify-between pb-2"
        style={{ borderBottom: "2px solid var(--ink)", fontSize: "11px" }}
      >
        <span style={{ fontWeight: 800, letterSpacing: "0.16em" }}>BILLGANG</span>
        <span className="tp-faded">{billDate}</span>
      </div>

      {/* Bill Title & Total + Receipt Thumbnail */}
      <div
        className="flex items-center justify-between gap-3 py-3"
        style={{ borderBottom: "1px dashed var(--ink)" }}
      >
        <div className="min-w-0 flex-1">
          <span className="tp-faded block text-[10px] font-bold uppercase tracking-wider">
            {details.bill.status === "settled" ? "ชำระครบแล้ว" : "สรุปยอดบิล"}
          </span>
          <h3 className="m-0 truncate font-bold" style={{ fontSize: "17px", lineHeight: 1.25 }}>
            {details.bill.name}
          </h3>
          <div
            className="mt-1 font-bold tabular-nums"
            style={{ fontSize: "24px", color: ACCENT }}
          >
            {money(total)}
          </div>
        </div>
        {activeImage && !imageError && (
          <div
            className="h-14 w-14 shrink-0 overflow-hidden"
            style={{ border: "2px solid var(--ink)", background: "var(--paper-shade)" }}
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

      {/* Section Header: Inverse Band */}
      <div
        className="tp-band tp-band-latin my-2.5 text-center"
        style={{
          fontSize: "11px",
          padding: "4px 8px",
          letterSpacing: "0.14em",
        }}
      >
        ใครจ่ายเท่าไหร่ · WHO PAYS WHAT
      </div>

      {/* People List */}
      <div className="space-y-1 py-1">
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
              className="flex items-center justify-between px-1 py-1.5"
              style={{ fontSize: "13px" }}
            >
              <div className="flex min-w-0 items-center gap-1.5 pr-2">
                <span className="truncate font-semibold">{name}</span>
                {isPayer && (
                  <span
                    className="shrink-0 px-1.5 py-0.5 font-bold"
                    style={{
                      fontSize: "9px",
                      background: INK,
                      color: PAPER,
                    }}
                  >
                    คนจ่าย
                  </span>
                )}
                {isConfirmed && !isPayer && (
                  <span
                    className="shrink-0 px-1.5 py-0.5 font-bold"
                    style={{
                      fontSize: "9px",
                      background: PAPER_SHADE,
                      color: INK,
                    }}
                  >
                    โอนแล้ว
                  </span>
                )}
              </div>
              <span className="shrink-0 font-bold tabular-nums">{money(person.owed)}</span>
            </div>
          );
        })}
      </div>

      {/* Extra line items (subtotal, service, vat) if any */}
      {(vat > 0 || service > 0) && (
        <>
          <hr className="tp-dash" style={{ margin: "10px 0 8px" }} />
          <div className="tp-soft space-y-1" style={{ fontSize: "11px" }}>
            <div className="flex justify-between">
              <span>ยอดรวมอาหาร</span>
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
        </>
      )}

      {/* PromptPay / Transfer target */}
      <hr className="tp-dash" style={{ margin: "10px 0" }} />
      <div
        className="p-2.5"
        style={{
          background: PAPER_SHADE,
          border: "1px solid rgba(35, 33, 30, 0.12)",
        }}
      >
        {payerPromptPay ? (
          <div>
            <div className="flex items-center justify-between text-[11px] tp-faded">
              <span>โอนเงินเข้าพร้อมเพย์</span>
              <span className="font-medium">{payerName}</span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span
                className="font-mono font-bold tabular-nums"
                style={{ fontSize: "16px", color: ACCENT, letterSpacing: "0.06em" }}
              >
                {formatPromptPay(payerPromptPay)}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-baseline justify-between text-[12px]">
            <span className="tp-faded">โอนเงินให้</span>
            <span className="font-bold">{payerName}</span>
          </div>
        )}
      </div>

      {/* Footer Barcode & Tagline with Mascot */}
      <div className="mt-3.5 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          crossOrigin="anonymous"
          src="/thermal/mascot-result-ready.png"
          alt="BillGang Mascot"
          className="tp-px mx-auto mb-1.5"
          width={56}
          height={56}
          style={{ width: "56px", height: "56px", imageRendering: "pixelated" }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/thermal/assets/barcode.png"
          alt="Barcode"
          className="tp-px mx-auto"
          width={180}
          height={36}
          style={{ width: "180px", height: "36px", objectFit: "contain" }}
        />
        <div
          className="tp-faded mt-2 font-mono"
          style={{ fontSize: "10px", letterSpacing: "0.12em" }}
        >
          THANK YOU · จ่ายแฟร์ เพื่อนอยู่ครบ
        </div>
      </div>
    </div>
  );
}
