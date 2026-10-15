"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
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

export function BillShareModal({
  isOpen,
  onClose,
  details,
  debts,
  payments,
  subtotal,
  vat,
  service,
  total,
}: BillShareModalProps) {
  const { t, formatDate } = useI18n();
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
      lines.push(`ลิงก์บิล: ${window.location.href}`);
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
      const bgColor = isSlip ? PAPER : theme === "dark" ? DESK_DARK : DESK;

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

          {format === "story" && (
            <div
              className="inline-flex items-center p-0.5"
              style={{ background: PAPER_SHADE }}
            >
              <button
                type="button"
                onClick={() => setTheme("light")}
                title="Light"
                style={{
                  ...tabBtn(theme === "light"),
                  minWidth: "34px",
                  padding: 0,
                  justifyContent: "center",
                }}
              >
                <Sun size={13} />
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                title="Dark"
                style={{
                  ...tabBtn(theme === "dark"),
                  minWidth: "34px",
                  padding: 0,
                  justifyContent: "center",
                }}
              >
                <Moon size={13} />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col items-center overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="my-auto flex w-full justify-center">
            {format === "slip" ? (
              <div
                ref={slipRef}
                className="w-full max-w-[310px] text-left sm:max-w-[330px]"
                style={{
                  background: PAPER,
                  color: INK,
                  padding: "18px 16px",
                  boxShadow: "4px 5px 0 rgba(35, 33, 30, 0.12)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-2.5"
                  style={{ borderBottom: `2px solid ${INK}`, fontSize: "11px" }}
                >
                  <span style={{ fontWeight: 700, letterSpacing: "0.14em" }}>BILLGANG</span>
                  <span style={{ opacity: 0.65 }}>{billDate}</span>
                </div>

                <div
                  className="flex items-center justify-between gap-3 py-3"
                  style={{ borderBottom: `1px dashed ${INK}` }}
                >
                  <div className="min-w-0 flex-1">
                    <h3
                      className="m-0 truncate font-bold"
                      style={{ fontSize: "16px", lineHeight: 1.2 }}
                    >
                      {details.bill.name}
                    </h3>
                    <div
                      className="mt-1 font-bold tabular-nums"
                      style={{ fontSize: "22px", color: ACCENT }}
                    >
                      {money(total)}
                    </div>
                  </div>

                  {activeImage && !imageError && (
                    <div
                      className="h-14 w-14 shrink-0 overflow-hidden"
                      style={{ border: `2px solid ${INK}`, background: PAPER_SHADE }}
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

                <div className="py-2.5">
                  <div
                    className="flex items-center justify-between pb-1.5"
                    style={{ fontSize: "10px", opacity: 0.65, fontWeight: 700 }}
                  >
                    <span>ใครจ่ายเท่าไหร่</span>
                    <span>ยอดที่ต้องโอน</span>
                  </div>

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
                        className="flex items-center justify-between py-2"
                        style={{
                          fontSize: "13px",
                          borderTop: `1px dashed rgba(35, 33, 30, 0.2)`,
                        }}
                      >
                        <div className="flex min-w-0 items-center gap-1.5 pr-2">
                          <span className="truncate font-medium">{name}</span>
                          {isPayer && (
                            <span
                              className="shrink-0 px-1.5 py-0.5"
                              style={{ fontSize: "9px", background: PAPER_SHADE }}
                            >
                              ผู้จ่าย
                            </span>
                          )}
                          {isConfirmed && !isPayer && (
                            <span className="shrink-0" style={{ fontSize: "9px", opacity: 0.7 }}>
                              โอนแล้ว
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-bold tabular-nums">{money(person.owed)}</span>
                      </div>
                    );
                  })}
                </div>

                {(details.bill.vat_pct > 0 || details.bill.service_charge_pct > 0) && (
                  <div
                    className="space-y-0.5 pb-1 pt-2"
                    style={{
                      fontSize: "10px",
                      opacity: 0.75,
                      borderTop: `1px dashed ${INK}`,
                    }}
                  >
                    <div className="flex justify-between">
                      <span>ยอดอาหาร</span>
                      <span className="font-medium tabular-nums" style={{ opacity: 1, color: INK }}>
                        {money(subtotal)}
                      </span>
                    </div>
                    {details.bill.service_charge_pct > 0 && (
                      <div className="flex justify-between">
                        <span>Service Charge ({details.bill.service_charge_pct}%)</span>
                        <span className="font-medium tabular-nums" style={{ color: INK }}>
                          {money(service)}
                        </span>
                      </div>
                    )}
                    {details.bill.vat_pct > 0 && (
                      <div className="flex justify-between">
                        <span>VAT ({details.bill.vat_pct}%)</span>
                        <span className="font-medium tabular-nums" style={{ color: INK }}>
                          {money(vat)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 pt-2.5" style={{ borderTop: `2px solid ${INK}` }}>
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between" style={{ fontSize: "12px" }}>
                      <span style={{ opacity: 0.65 }}>พร้อมเพย์ ({payerName})</span>
                      <span className="font-mono font-bold tabular-nums">{payerPromptPay}</span>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between" style={{ fontSize: "12px" }}>
                      <span style={{ opacity: 0.65 }}>โอนเงินให้</span>
                      <span className="font-semibold">{payerName}</span>
                    </div>
                  )}
                </div>

                <div
                  className="mt-3 text-center"
                  style={{ fontSize: "9px", letterSpacing: "0.16em", opacity: 0.4 }}
                >
                  BILLGANG.APP
                </div>
              </div>
            ) : (
              <div
                ref={storyRef}
                className="flex aspect-[9/16] w-[265px] flex-col justify-between text-left sm:w-[285px]"
                style={{
                  backgroundColor: theme === "dark" ? DESK_DARK : DESK,
                  color: theme === "dark" ? PAPER : INK,
                  padding: "18px 16px",
                  boxShadow: "4px 5px 0 rgba(35, 33, 30, 0.16)",
                }}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between" style={{ fontSize: "10px" }}>
                    <span style={{ fontWeight: 800, letterSpacing: "0.16em", color: ACCENT }}>
                      BILLGANG
                    </span>
                    <span className="tabular-nums" style={{ opacity: 0.7 }}>
                      {billDate}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <h2
                        className="m-0 line-clamp-2 font-bold leading-tight"
                        style={{ fontSize: "22px" }}
                      >
                        {details.bill.name}
                      </h2>
                      <div className="mt-1 font-bold tabular-nums" style={{ fontSize: "14px", color: ACCENT }}>
                        ยอดรวม {money(total)}
                      </div>
                    </div>

                    {activeImage && !imageError && (
                      <div
                        className="h-12 w-12 shrink-0 overflow-hidden sm:h-13 sm:w-13"
                        style={{
                          border: `2px solid ${theme === "dark" ? PAPER : INK}`,
                          background: theme === "dark" ? "rgba(255,255,255,0.08)" : PAPER,
                        }}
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
                </div>

                <div className="my-auto space-y-2 py-3">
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
                        className="flex items-center justify-between px-3 py-2"
                        style={{
                          background: theme === "dark" ? "rgba(251,250,246,0.08)" : PAPER,
                          color: theme === "dark" ? PAPER : INK,
                          boxShadow:
                            theme === "dark" ? "none" : "3px 3px 0 rgba(35, 33, 30, 0.12)",
                        }}
                      >
                        <div className="flex min-w-0 items-center gap-1.5 truncate pr-2">
                          <span className="truncate text-xs font-bold">{name}</span>
                          {isPayer && (
                            <span
                              className="shrink-0 px-1.5 py-0.5 font-bold"
                              style={{
                                fontSize: "9px",
                                background: theme === "dark" ? "rgba(196,92,38,0.35)" : PAPER_SHADE,
                              }}
                            >
                              คนจ่าย
                            </span>
                          )}
                          {isConfirmed && !isPayer && (
                            <span className="shrink-0 font-bold" style={{ fontSize: "9px", opacity: 0.75 }}>
                              โอนแล้ว
                            </span>
                          )}
                          {!isPayer && !isConfirmed && (
                            <span className="shrink-0" style={{ fontSize: "9px", opacity: 0.6 }}>
                              รอโอน
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-sm font-bold tabular-nums">
                          {money(person.owed)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div
                  className="px-3 py-2.5"
                  style={{
                    background: theme === "dark" ? "rgba(251,250,246,0.08)" : PAPER,
                    boxShadow: theme === "dark" ? "none" : "3px 3px 0 rgba(35, 33, 30, 0.12)",
                  }}
                >
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between">
                      <span style={{ fontSize: "11px", opacity: 0.7 }}>พร้อมเพย์ ({payerName})</span>
                      <span
                        className="font-mono text-xs font-bold tracking-wider tabular-nums sm:text-sm"
                        style={{ color: ACCENT }}
                      >
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <div className="text-center text-xs" style={{ opacity: 0.75 }}>
                      โอนเงินให้ {payerName}
                    </div>
                  )}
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
          </div>
        </div>
      </div>
    </div>
  );
}
