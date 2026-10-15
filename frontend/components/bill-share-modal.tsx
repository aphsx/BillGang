"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Home,
  Receipt,
  Share2,
  Smartphone,
  X,
  Moon,
  Sun,
} from "lucide-react";
import { toCanvas } from "html-to-image";
import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";

type BillShareModalProps = {
  isOpen: boolean;
  onClose: () => void;
  details: BillDetails;
  debts: DebtSummary;
  payments: Payment[];
  subtotal: number;
  vat: number;
  service: number;
  discount?: number;
  total: number;
};

const PAPER = "#fbfaf6";
const PAPER_SHADE = "#efece4";
const INK = "#23211e";
const DESK = "#dedbd3";
const DESK_DARK = "#1b1a18";
const ACCENT = "#c45c26";

const panelStyle = {
  background: PAPER,
  color: INK,
  padding: "14px",
  boxShadow: "4px 5px 0 rgba(35, 33, 30, 0.12)",
} as const;

function formatPromptPay(val?: string | null) {
  if (!val) return "";
  const cleaned = val.replace(/\D/g, "");
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  if (cleaned.length === 13) {
    return `${cleaned.slice(0, 1)}-${cleaned.slice(1, 5)}-${cleaned.slice(5, 10)}-${cleaned.slice(10, 12)}-${cleaned.slice(12)}`;
  }
  return val;
}

export function BillShareModal({
  isOpen,
  onClose,
  details,
  debts,
  payments,
  subtotal,
  vat,
  service,
  discount = 0,
  total,
}: BillShareModalProps) {
  const { t, formatDate, locale } = useI18n();
  const router = useRouter();
  const [format, setFormat] = useState<"slip" | "story">("slip");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [imageError, setImageError] = useState(false);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);

  const slipRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    const originalPosition = document.body.style.position;
    const originalWidth = document.body.style.width;
    const scrollY = window.scrollY;

    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.position = originalPosition;
      document.body.style.top = "";
      document.body.style.width = originalWidth;
      document.body.style.overflow = originalOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [isOpen]);

  const imageUrl = details?.bill?.receipt_image_url;
  useEffect(() => {
    let isMounted = true;
    if (!imageUrl) {
      setReceiptDataUrl(null);
      return;
    }

    fetch(imageUrl)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || !isMounted) return;
        const reader = new FileReader();
        reader.onloadend = () => {
          if (isMounted && typeof reader.result === "string") {
            setReceiptDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        if (isMounted) setReceiptDataUrl(imageUrl);
      });

    return () => {
      isMounted = false;
    };
  }, [imageUrl]);

  if (!isOpen) return null;

  const activeImage = receiptDataUrl || imageUrl;
  const payerId = details.bill.paid_by || details.bill.created_by;
  const payerMember = details.members.find((m) => m.user_id === payerId);
  const payerName = payerMember?.user.display_name || payerMember?.user.email || "ผู้จ่ายบิล";
  const payerPromptPay = payerMember?.user.promptpay_number;
  const billDate = formatDate(details.bill.date || details.bill.created_at || new Date().toISOString());

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const getTargetNode = () => {
    return format === "story" ? storyRef.current : slipRef.current;
  };

  const buildShareText = () => {
    const lines = [
      `สรุปยอดบิล: ${details.bill.name}`,
      `วันที่: ${billDate}`,
      `ยอดรวม: ${money(total)}`,
      "",
      "รายชื่อและยอดที่ต้องชำระ:",
    ];

    debts.per_person.forEach((person) => {
      const name = person.user?.display_name || person.user?.email || "สมาชิก";
      const isPayer = person.user_id === payerId;
      const isConfirmed = payments.some(
        (p) =>
          p.from_user_id === person.user_id &&
          p.to_user_id === payerId &&
          p.status === "confirmed",
      );
      const tag = isPayer ? "ผู้จ่าย" : isConfirmed ? "ชำระแล้ว" : "รอชำระ";
      lines.push(`- ${name}: ${money(person.owed)} (${tag})`);
    });

    lines.push("");
    lines.push(`โอนให้: ${payerName}`);
    if (payerPromptPay) {
      lines.push(`พร้อมเพย์: ${payerPromptPay}`);
    }
    if (typeof window !== "undefined") {
      lines.push(`ลิงก์บิล: ${window.location.origin}/bills/${details.bill.id}/summary`);
    }

    return lines.join("\n");
  };

  const handleCopyText = async () => {
    try {
      const text = buildShareText();
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      showToast(t("share.copySummarySuccess"));
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      showToast(t("common.error"));
    }
  };

  interface CapturedResult {
    dataUrl: string;
    blob: Blob;
    filename: string;
    mimeType: string;
    sizeKb: number;
  }

  const captureOptimizedImage = async (): Promise<CapturedResult | null> => {
    const node = getTargetNode();
    if (!node) return null;

    try {
      const isSlip = format === "slip";
      const bgColor = PAPER;

      const canvas = await toCanvas(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: bgColor,
      });

      const mimeType = "image/jpeg";
      const ext = "jpg";
      const quality = 0.85;

      const dataUrl = canvas.toDataURL(mimeType, quality);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, mimeType, quality);
      });

      if (!blob) return null;

      const sizeKb = Math.round(blob.size / 1024);
      const safeBillName = details.bill.name.replace(/\s+/g, "_");
      const filename = isSlip
        ? `bill-${safeBillName}.${ext}`
        : `billgang-story-${details.bill.id.slice(0, 6)}.${ext}`;

      return {
        dataUrl,
        blob,
        filename,
        mimeType,
        sizeKb,
      };
    } catch (err) {
      console.error("Capture error:", err);
      return null;
    }
  };

  const handleNativeShare = async () => {
    setGenerating(true);
    try {
      const captured = await captureOptimizedImage();
      if (!captured) throw new Error("ไม่สามารถสร้างรูปภาพได้");

      const file = new File([captured.blob], captured.filename, { type: captured.mimeType });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: details.bill.name,
          text: `สรุปบิล ${details.bill.name} ยอดรวม ${money(total)}`,
        });
      } else {
        const link = document.createElement("a");
        link.download = captured.filename;
        link.href = captured.dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`บันทึกรูปภาพเรียบร้อย (${captured.sizeKb} KB)`);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error("Share error:", err);
        await handleDownloadImage();
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadImage = async () => {
    setGenerating(true);
    try {
      const captured = await captureOptimizedImage();
      if (!captured) throw new Error("ไม่สามารถสร้างรูปภาพได้");

      const link = document.createElement("a");
      link.download = captured.filename;
      link.href = captured.dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast(`บันทึกรูปภาพสำเร็จ (${captured.sizeKb} KB)`);
    } catch (err) {
      console.error("Download error:", err);
      showToast("ไม่สามารถดาวน์โหลดรูปได้");
    } finally {
      setGenerating(false);
    }
  };

  const tabBtn = (active: boolean) =>
    ({
      minHeight: "34px",
      padding: "0 12px",
      fontSize: "12px",
      gap: "6px",
      border: "none",
      boxShadow: "none",
      background: active ? INK : "transparent",
      color: active ? PAPER : INK,
      cursor: "pointer",
      fontWeight: 700,
      display: "inline-flex",
      alignItems: "center",
    }) as const;

  return (
    <div
      className="tp-desk fixed inset-0 z-50 flex items-end justify-center overscroll-contain sm:items-center sm:p-4"
      style={{ background: "rgba(27, 26, 24, 0.55)" }}
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex h-[92dvh] max-h-[92dvh] w-full max-w-md flex-col overflow-hidden sm:h-auto sm:max-h-[88vh]"
        style={{
          background: DESK,
          boxShadow: "6px 8px 0 rgba(35, 33, 30, 0.2)",
        }}
      >
        <div
          className="mx-auto mt-2.5 h-1 w-9 shrink-0 sm:hidden"
          style={{ background: "rgba(35, 33, 30, 0.25)" }}
        />

        <div
          className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-5"
          style={{ background: PAPER, boxShadow: "0 2px 0 rgba(35, 33, 30, 0.08)" }}
        >
          <h2 className="m-0 font-bold" style={{ fontSize: "15px", color: INK }}>
            {t("share.modalTitle")}
          </h2>
          <button
            type="button"
            className="tp-btn tp-btn-paper cursor-pointer"
            onClick={onClose}
            aria-label={t("common.close")}
            style={{
              minHeight: "36px",
              minWidth: "36px",
              padding: 0,
              justifyContent: "center",
              boxShadow: "none",
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-2.5 sm:px-5"
          style={{ background: PAPER }}
        >
          <div
            className="inline-flex items-center p-0.5"
            style={{ background: PAPER_SHADE }}
          >
            <button type="button" onClick={() => setFormat("slip")} style={tabBtn(format === "slip")}>
              <Receipt size={13} />
              แชร์เข้าแชท
            </button>
            <button type="button" onClick={() => setFormat("story")} style={tabBtn(format === "story")}>
              <Smartphone size={13} />
              สตอรี่ IG
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="my-auto flex w-full justify-center">
            {format === "slip" ? (
              <div
                ref={slipRef}
                className="tp-slip tp-tear-bot w-full max-w-[310px] text-left sm:max-w-[330px]"
                style={{
                  padding: "18px 16px",
                  filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
                }}
              >
                <div className="flex items-center justify-between pb-2" style={{ borderBottom: "1px solid var(--ink)", fontSize: "11px" }}>
                  <span style={{ fontWeight: 700, letterSpacing: "0.14em" }}>BILLGANG</span>
                  <span className="tp-faded">{billDate}</span>
                </div>

                <div className="flex items-center justify-between gap-3 py-2.5" style={{ borderBottom: "1px dashed var(--rule)" }}>
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 truncate font-bold" style={{ fontSize: "16px", lineHeight: 1.2 }}>
                      {details.bill.name}
                    </h3>
                    <div className="mt-1 font-bold tabular-nums" style={{ fontSize: "20px", color: ACCENT }}>
                      {money(total)}
                    </div>
                  </div>
                  {activeImage && !imageError && (
                    <div
                      className="h-12 w-12 shrink-0 overflow-hidden"
                      style={{ border: "1px solid var(--ink)", background: "var(--paper-shade)" }}
                    >
                      <img
                        crossOrigin="anonymous"
                        src={activeImage}
                        alt="Receipt"
                        className="h-full w-full object-cover"
                        onError={() => setImageError(true)}
                      />
                    </div>
                  )}
                </div>

                <div className="py-2">
                  <div className="tp-faded flex items-center justify-between pb-1" style={{ fontSize: "10px", fontWeight: 700 }}>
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
                      const name = person.user?.display_name || person.user?.email || "สมาชิก";
                      return (
                        <div
                          key={person.user_id}
                          className="flex items-center justify-between py-0.5"
                          style={{ fontSize: "13px", lineHeight: "1.3" }}
                        >
                          <div className="flex min-w-0 items-center gap-1.5 pr-2">
                            <span className="truncate font-medium">{name}</span>
                            {isPayer && (
                              <span className="shrink-0 px-1.5 py-0.5" style={{ fontSize: "9px", background: "var(--paper-shade)" }}>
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

                {(vat > 0 || service > 0 || discount > 0) && (
                  <div className="tp-soft space-y-0.5 pb-1 pt-2" style={{ fontSize: "10px", borderTop: "1px dashed var(--rule)" }}>
                    <div className="flex justify-between">
                      <span>ยอดอาหาร</span>
                      <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>{money(subtotal)}</span>
                    </div>
                    {service > 0 && (
                      <div className="flex justify-between">
                        <span>Service Charge ({details.bill.service_charge_pct}%)</span>
                        <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>{money(service)}</span>
                      </div>
                    )}
                    {discount > 0 && (
                      <div className="flex justify-between">
                        <span>ส่วนลด</span>
                        <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>−{money(discount)}</span>
                      </div>
                    )}
                    {vat > 0 && (
                      <div className="flex justify-between">
                        <span>VAT ({details.bill.vat_pct}%)</span>
                        <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>{money(vat)}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-2.5 pt-2" style={{ borderTop: "1px dashed var(--rule)", fontSize: "12px" }}>
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between">
                      <span className="tp-faded">พร้อมเพย์ ({payerName})</span>
                      <span className="font-mono font-bold tabular-nums">{payerPromptPay}</span>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between">
                      <span className="tp-faded">โอนเงินให้</span>
                      <span className="font-semibold">{payerName}</span>
                    </div>
                  )}
                </div>

                {/* Mascot & Barcode Footer */}
                <div className="mt-3 text-center">
                  <img
                    crossOrigin="anonymous"
                    src="/thermal/mascot-result-ready.png"
                    alt="BillGang Mascot"
                    className="tp-px mx-auto mb-1"
                    width={48}
                    height={48}
                    style={{ width: "48px", height: "48px", imageRendering: "pixelated" }}
                  />
                  <img
                    src="/_blob/5f05751c62c38089cf13c92d6e33257d"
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
            ) : (
              <div
                ref={storyRef}
                className="tp-slip tp-tear-bot w-full max-w-[310px] text-left sm:max-w-[330px]"
                style={{
                  padding: "18px 16px",
                  filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
                }}
              >
                {/* Header: Brand & Date */}
                <div className="flex items-center justify-between pb-2" style={{ borderBottom: "2px solid var(--ink)", fontSize: "11px" }}>
                  <span style={{ fontWeight: 800, letterSpacing: "0.16em" }}>BILLGANG</span>
                  <span className="tp-faded">{billDate}</span>
                </div>

                {/* Bill Title & Total + Receipt Thumbnail */}
                <div className="flex items-center justify-between gap-3 py-3" style={{ borderBottom: "1px dashed var(--ink)" }}>
                  <div className="min-w-0 flex-1">
                    <span className="tp-faded block text-[10px] font-bold uppercase tracking-wider">
                      {details.bill.status === "settled" ? "ชำระครบแล้ว" : "สรุปยอดบิล"}
                    </span>
                    <h3 className="m-0 truncate font-bold" style={{ fontSize: "17px", lineHeight: 1.25 }}>
                      {details.bill.name}
                    </h3>
                    <div className="mt-1 font-bold tabular-nums" style={{ fontSize: "24px", color: ACCENT }}>
                      {money(total)}
                    </div>
                  </div>
                  {activeImage && !imageError && (
                    <div
                      className="h-14 w-14 shrink-0 overflow-hidden"
                      style={{ border: "2px solid var(--ink)", background: "var(--paper-shade)" }}
                    >
                      <img
                        crossOrigin="anonymous"
                        src={activeImage}
                        alt="Receipt"
                        className="h-full w-full object-cover"
                        onError={() => setImageError(true)}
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

                {/* People List: NO DOTS BETWEEN THEM */}
                <div className="space-y-1 py-1">
                  {debts.per_person.map((person) => {
                    const isPayer = person.user_id === payerId;
                    const isConfirmed = payments.some(
                      (p) =>
                        p.from_user_id === person.user_id &&
                        p.to_user_id === payerId &&
                        p.status === "confirmed",
                    );
                    const name = person.user?.display_name || person.user?.email || "สมาชิก";
                    return (
                      <div
                        key={person.user_id}
                        className="flex items-center justify-between py-1.5 px-1"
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

                {/* Extra line items (subtotal, service, discount, vat) if any */}
                {(vat > 0 || service > 0 || discount > 0) && (
                  <>
                    <hr className="tp-dash" style={{ margin: "10px 0 8px" }} />
                    <div className="tp-soft space-y-1" style={{ fontSize: "11px" }}>
                      <div className="flex justify-between">
                        <span>ยอดรวมอาหาร</span>
                        <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>{money(subtotal)}</span>
                      </div>
                      {service > 0 && (
                        <div className="flex justify-between">
                          <span>Service Charge ({details.bill.service_charge_pct}%)</span>
                          <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>{money(service)}</span>
                        </div>
                      )}
                      {discount > 0 && (
                        <div className="flex justify-between" style={{ color: ACCENT }}>
                          <span>ส่วนลด</span>
                          <span className="font-bold tabular-nums">−{money(discount)}</span>
                        </div>
                      )}
                      {vat > 0 && (
                        <div className="flex justify-between">
                          <span>VAT ({details.bill.vat_pct}%)</span>
                          <span className="font-medium tabular-nums" style={{ color: "var(--ink)" }}>{money(vat)}</span>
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
                        <span className="font-mono font-bold tabular-nums" style={{ fontSize: "16px", color: ACCENT, letterSpacing: "0.06em" }}>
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
                  <img
                    crossOrigin="anonymous"
                    src="/thermal/mascot-result-ready.png"
                    alt="BillGang Mascot"
                    className="tp-px mx-auto mb-1.5"
                    width={56}
                    height={56}
                    style={{ width: "56px", height: "56px", imageRendering: "pixelated" }}
                  />
                  <img
                    src="/_blob/5f05751c62c38089cf13c92d6e33257d"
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
            )}
          </div>

          {toastMessage && (
            <div
              className="my-2 inline-flex shrink-0 items-center gap-1.5 px-3.5 py-1 text-xs font-bold"
              style={{ background: INK, color: PAPER }}
            >
              <Check size={13} />
              {toastMessage}
            </div>
          )}
        </div>

        <div
          className="shrink-0 px-4 py-3 sm:px-5"
          style={{
            ...panelStyle,
            paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
            boxShadow: "0 -3px 0 rgba(35, 33, 30, 0.08)",
          }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleNativeShare()}
              className="tp-btn flex-1 cursor-pointer"
              style={{
                minHeight: "44px",
                justifyContent: "center",
                fontSize: "13px",
                gap: "8px",
                opacity: generating ? 0.5 : 1,
              }}
            >
              <Share2 size={15} />
              <span>{generating ? t("share.downloading") : t("summary.shareBill")}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleDownloadImage()}
              title={t("paid.saveQr")}
              className="tp-btn tp-btn-paper cursor-pointer"
              style={{
                minHeight: "44px",
                padding: "0 12px",
                fontSize: "12px",
                gap: "6px",
                boxShadow: "none",
                opacity: generating ? 0.5 : 1,
              }}
            >
              <Download size={15} />
              <span>{t("common.save")}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleCopyText()}
              title={t("share.copySummaryText")}
              className="tp-btn tp-btn-paper cursor-pointer"
              style={{
                minHeight: "44px",
                padding: "0 12px",
                fontSize: "12px",
                gap: "6px",
                boxShadow: "none",
                opacity: generating ? 0.5 : 1,
              }}
            >
              {copiedText ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedText ? t("common.copied") : t("common.copy")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/");
              }}
              title={locale === "th" ? "เสร็จสิ้น" : "Done"}
              className="tp-btn tp-btn-paper cursor-pointer"
              style={{
                minHeight: "44px",
                padding: "0 14px",
                fontSize: "13px",
                gap: "6px",
                boxShadow: "none",
              }}
            >
              <Check size={15} />
              <span>{locale === "th" ? "เสร็จสิ้น" : "Done"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
