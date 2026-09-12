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
  // Default to "slip" (สลิปแชท) as requested
  const [format, setFormat] = useState<"slip" | "story">("slip");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [imageError, setImageError] = useState(false);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);

  const slipRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  // 100% Mobile body scroll lock: prevents background scrolling on iOS Safari and Android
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

  // Load receipt image as Data URL so html-to-image renders it without CORS taint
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
      `🧾 สรุปยอดบิล: ${details.bill.name}`,
      `📅 วันที่: ${billDate}`,
      `💰 ยอดรวม: ${money(total)}`,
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
      showToast("คัดลอกข้อความสรุปแล้ว");
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      showToast("ไม่สามารถคัดลอกข้อความได้");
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

    // Strip checkerboard UI helper before capturing story
    const origBgImage = node.style.backgroundImage;
    const origBgSize = node.style.backgroundSize;
    const origBgPos = node.style.backgroundPosition;
    if (format === "story") {
      node.style.backgroundImage = "none";
      node.style.backgroundSize = "";
      node.style.backgroundPosition = "";
    }

    try {
      const isSlip = format === "slip";
      const bgColor = isSlip
        ? theme === "dark"
          ? "#12151d"
          : "#ffffff"
        : undefined;

      // 2x Retina pixel ratio gives razor-sharp text and pixel-aligned borders without fractional interpolation blur
      const canvas = await toCanvas(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: bgColor,
      });

      let mimeType = "image/jpeg";
      let ext = "jpg";
      let quality = 0.85;

      if (!isSlip) {
        // Story requires alpha transparency for sticker template
        // Check if browser supports canvas WebP export
        const testWebp = canvas.toDataURL("image/webp", 0.85);
        if (testWebp.startsWith("data:image/webp")) {
          mimeType = "image/webp";
          ext = "webp";
          quality = 0.85;
        } else {
          // Fallback to PNG for browsers that do not support WebP canvas encoding
          mimeType = "image/png";
          ext = "png";
          quality = 0.9;
        }
      }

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
    } finally {
      if (format === "story") {
        node.style.backgroundImage = origBgImage;
        node.style.backgroundSize = origBgSize;
        node.style.backgroundPosition = origBgPos;
      }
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs overscroll-contain transition-opacity"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[92dvh] max-h-[92dvh] sm:h-auto sm:max-h-[88vh] w-full max-w-md flex-col rounded-t-[28px] sm:rounded-3xl bg-white shadow-2xl border border-line overflow-hidden animate-in fade-in slide-in-from-bottom duration-200">
        {/* Mobile Pull Handle */}
        <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-slate-300 sm:hidden shrink-0" />

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-line px-4 py-3 sm:px-5 sm:py-3.5 bg-white shrink-0">
          <div>
            <h2 className="text-sm font-bold text-ink tracking-tight">{t("share.modalTitle")}</h2>
          </div>
          <button
            type="button"
            className="grid h-8 w-8 place-items-center rounded-full bg-soft text-blue hover:bg-soft/70 transition-colors"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Controls: Format & Theme Switcher */}
        <div className="flex items-center justify-between px-4 pt-2.5 pb-2 sm:px-5 gap-2 bg-white shrink-0">
          {/* Format Tabs (Default: แชร์เข้าแชท) */}
          <div className="flex items-center rounded-xl bg-input border border-line/60 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFormat("slip")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition-all ${
                format === "slip"
                  ? "bg-white text-blue shadow-sm"
                  : "text-muted hover:text-ink font-medium"
              }`}
            >
              <Receipt size={13} />
              แชร์เข้าแชท
            </button>
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition-all ${
                format === "story"
                  ? "bg-white text-blue shadow-sm"
                  : "text-muted hover:text-ink font-medium"
              }`}
            >
              <Smartphone size={13} />
              สตอรี่ IG
            </button>
          </div>

          {/* Theme Toggle (Light / Dark) for Story */}
          {format === "story" && (
            <div className="flex items-center rounded-xl bg-input border border-line/60 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`grid h-7 w-7 place-items-center rounded-lg transition-all ${
                  theme === "light"
                    ? "bg-white text-blue shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
                title="ธีมสว่าง (BillGang Light)"
              >
                <Sun size={13} />
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`grid h-7 w-7 place-items-center rounded-lg transition-all ${
                  theme === "dark"
                    ? "bg-ink text-white shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
                title="ธีมมืด (BillGang Dark)"
              >
                <Moon size={13} />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Preview Area (Scaled for mobile viewport) */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4 text-center bg-bg flex flex-col items-center justify-start sm:justify-center">
          <div className="flex justify-center w-full my-auto">
            {format === "slip" ? (
              /* MINIMALIST CHAT SLIP: Clean, quiet, modern receipt aesthetic */
              <div
                ref={slipRef}
                className="w-full max-w-[310px] sm:max-w-[330px] text-left rounded-2xl bg-white border border-line shadow-xs font-sans p-4 sm:p-5 text-ink"
              >
                {/* 1. Header: Brand & Date */}
                <div className="flex items-center justify-between pb-2.5 border-b border-line/60 text-xs">
                  <span className="font-bold tracking-wider text-ink uppercase text-[11px]">
                    BILLGANG
                  </span>
                  <span className="text-[11px] text-muted tabular-nums">
                    {billDate}
                  </span>
                </div>

                {/* 2. Bill Name, Total & Clean Receipt Photo */}
                <div className="py-3 border-b border-line/60 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-ink truncate">
                      {details.bill.name}
                    </h3>
                    <div className="text-2xl font-black tracking-tight text-ink tabular-nums mt-0.5">
                      {money(total)}
                    </div>
                  </div>

                  {activeImage && !imageError && (
                    <div className="h-13 w-13 sm:h-14 sm:w-14 shrink-0 overflow-hidden rounded-xl border border-line/80 bg-slate-50">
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

                {/* 3. Who Owes What: Minimalist Clean List */}
                <div className="py-2.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-muted uppercase tracking-wider pb-1.5">
                    <span>ใครจ่ายเท่าไหร่</span>
                    <span>ยอดที่ต้องโอน</span>
                  </div>

                  <div className="divide-y divide-slate-100">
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
                          className="flex items-center justify-between py-2 text-xs sm:text-sm"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 pr-2">
                            <span className="truncate font-medium text-ink">
                              {name}
                            </span>
                            {isPayer && (
                              <span className="text-[9px] text-muted bg-slate-100 px-1.5 py-0.5 rounded font-medium shrink-0">
                                ผู้จ่าย
                              </span>
                            )}
                            {isConfirmed && !isPayer && (
                              <span className="text-[9px] text-emerald-600 font-medium shrink-0">
                                โอนแล้ว
                              </span>
                            )}
                          </div>

                          <span className="font-bold text-ink tabular-nums shrink-0 text-sm sm:text-base">
                            {money(person.owed)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Charges breakdown (if VAT/Service exists) */}
                {(details.bill.vat_pct > 0 || details.bill.service_charge_pct > 0) && (
                  <div className="text-[10px] text-muted border-t border-line/60 pt-2 pb-1 space-y-0.5">
                    <div className="flex justify-between">
                      <span>ยอดอาหาร</span>
                      <span className="tabular-nums font-medium text-ink">{money(subtotal)}</span>
                    </div>
                    {details.bill.service_charge_pct > 0 && (
                      <div className="flex justify-between">
                        <span>Service Charge ({details.bill.service_charge_pct}%)</span>
                        <span className="tabular-nums font-medium text-ink">{money(service)}</span>
                      </div>
                    )}
                    {details.bill.vat_pct > 0 && (
                      <div className="flex justify-between">
                        <span>VAT ({details.bill.vat_pct}%)</span>
                        <span className="tabular-nums font-medium text-ink">{money(vat)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Minimalist Payment / PromptPay Footer */}
                <div className="mt-3 pt-2.5 border-t border-line/60">
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[11px] text-muted">พร้อมเพย์ ({payerName})</span>
                      <span className="font-mono font-bold text-ink text-xs sm:text-sm tabular-nums">
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[11px] text-muted">โอนเงินให้</span>
                      <span className="font-semibold text-ink">{payerName}</span>
                    </div>
                  )}
                </div>

                {/* Footer Brand */}
                <div className="mt-3 text-center text-[9px] text-slate-300 font-medium tracking-widest uppercase">
                  billgang.app
                </div>
              </div>
            ) : (
              /* TRANSPARENT STORY 9:16 (Sticker template style) */
              <div
                ref={storyRef}
                style={{
                  backgroundColor: "transparent",
                  backgroundImage:
                    "linear-gradient(45deg,#e2e8f0 25%,transparent 25%)," +
                    "linear-gradient(-45deg,#e2e8f0 25%,transparent 25%)," +
                    "linear-gradient(45deg,transparent 75%,#e2e8f0 75%)," +
                    "linear-gradient(-45deg,transparent 75%,#e2e8f0 75%)",
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
                }}
                className="w-[265px] sm:w-[285px] aspect-[9/16] text-left p-4 sm:p-5 flex flex-col justify-between font-sans"
              >
                {/* 1. Header: Pure text, NO background box */}
                <div className="px-0.5">
                  <div className="flex items-center justify-between text-[10px] mb-2">
                    <span
                      className={`font-black tracking-widest uppercase ${
                        theme === "dark" ? "text-[#7e85ff]" : "text-blue"
                      }`}
                    >
                      BILLGANG
                    </span>
                    <span
                      className={`tabular-nums font-medium ${
                        theme === "dark" ? "text-slate-400" : "text-muted"
                      }`}
                    >
                      {billDate}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex-1 min-w-0">
                      <h2
                        className={`text-xl sm:text-2xl font-black tracking-tight line-clamp-2 leading-tight ${
                          theme === "dark" ? "text-white" : "text-ink"
                        }`}
                      >
                        {details.bill.name}
                      </h2>

                      <div
                        className={`text-sm sm:text-base mt-1 tabular-nums font-bold ${
                          theme === "dark" ? "text-[#9ca3ff]" : "text-blue"
                        }`}
                      >
                        ยอดรวม {money(total)}
                      </div>
                    </div>

                    {activeImage && !imageError && (
                      <div className="relative shrink-0">
                        <div
                          className={`h-12 w-12 sm:h-13 sm:w-13 overflow-hidden rounded-2xl border shadow-xs ${
                            theme === "dark"
                              ? "border-white/20 bg-white/10"
                              : "border-line bg-white"
                          }`}
                        >
                          <img
                            crossOrigin="anonymous"
                            src={activeImage}
                            alt="Receipt"
                            className="h-full w-full object-cover"
                            onError={() => setImageError(true)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Middle: Floating blocks for each person */}
                <div className="my-auto py-3 space-y-2">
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
                        className={`flex items-center justify-between rounded-xl px-3 py-2 shadow-xs border ${
                          theme === "dark"
                            ? isPayer
                              ? "bg-[#252b42] text-white border-white/10"
                              : "bg-[#1c2033] text-white border-white/10"
                            : isPayer
                              ? "bg-white text-ink border-blue/20 ring-1 ring-blue/15"
                              : "bg-white text-ink border-slate-200/80"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 pr-2 truncate">
                          <span
                            className={`truncate text-xs font-bold ${
                              theme === "dark" ? "text-slate-100" : "text-ink"
                            }`}
                          >
                            {name}
                          </span>
                          {isPayer && (
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                theme === "dark"
                                  ? "bg-blue/30 text-[#c7d2fe]"
                                  : "bg-soft text-blue"
                              }`}
                            >
                              คนจ่าย
                            </span>
                          )}
                          {isConfirmed && !isPayer && (
                            <span className="text-[9px] text-success font-bold">
                              โอนแล้ว
                            </span>
                          )}
                          {!isPayer && !isConfirmed && (
                            <span
                              className={`text-[9px] font-medium ${
                                theme === "dark" ? "text-slate-400" : "text-muted"
                              }`}
                            >
                              รอโอน
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-black tabular-nums shrink-0 text-sm ${
                            theme === "dark" ? "text-white" : "text-ink"
                          }`}
                        >
                          {money(person.owed)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* 3. Footer: Floating PromptPay block */}
                <div
                  className={`rounded-xl px-3 py-2.5 shadow-xs border ${
                    theme === "dark"
                      ? "bg-[#1c2033] border-white/10 text-white"
                      : "bg-white border-slate-200/80 text-ink"
                  }`}
                >
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between">
                      <span
                        className={`text-[11px] font-medium ${
                          theme === "dark" ? "text-slate-400" : "text-muted"
                        }`}
                      >
                        พร้อมเพย์ ({payerName})
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-mono font-black tracking-wider tabular-nums ${
                          theme === "dark" ? "text-[#7e85ff]" : "text-blue"
                        }`}
                      >
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`text-xs font-medium text-center ${
                        theme === "dark" ? "text-slate-400" : "text-muted"
                      }`}
                    >
                      โอนเงินให้ {payerName}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Toast feedback */}
          {toastMessage && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-bold text-white shadow-md animate-in fade-in my-1 shrink-0">
              <Check size={13} className="text-success" />
              {toastMessage}
            </div>
          )}
        </div>

        {/* Compact 1-Row Action Bar with Safe Area padding */}
        <div className="border-t border-line bg-white px-4 py-3 sm:px-5 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2">
            {/* Primary Action Button (BillGang Blue) */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleNativeShare()}
              className="flex-1 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue hover:bg-blue-dark text-white text-xs font-bold shadow-sm disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Share2 size={15} className="shrink-0" />
              <span>{t("summary.shareBill")}</span>
            </button>

            {/* Save Image Tool */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleDownloadImage()}
              title={t("paid.saveQr")}
              className="shrink-0 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 sm:px-3.5 text-xs font-bold text-ink hover:bg-soft/40 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Download size={15} className="shrink-0 text-blue" />
              <span>{t("common.save")}</span>
            </button>

            {/* Copy Text Tool */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleCopyText()}
              title={t("share.copySummaryText")}
              className="shrink-0 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 sm:px-3.5 text-xs font-bold text-ink hover:bg-soft/40 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              {copiedText ? (
                <Check size={15} className="shrink-0 text-success" />
              ) : (
                <Copy size={15} className="shrink-0 text-blue" />
              )}
              <span>{copiedText ? t("common.copied") : t("common.copy")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
