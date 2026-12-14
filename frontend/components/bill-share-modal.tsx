"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  Receipt,
  Share2,
  Smartphone,
  X,
} from "lucide-react";
import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";
import {
  buildBillShareText,
  captureElementToOptimizedImage,
  triggerDownload,
} from "@/lib/share-utils";
import { SlipSharePreview } from "./share/slip-share-preview";
import { StorySharePreview } from "./share/story-share-preview";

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
  const { t, formatDate, locale } = useI18n();
  const router = useRouter();
  const [format, setFormat] = useState<"slip" | "story">("slip");
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [imageError, setImageError] = useState(false);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | null>(null);

  const slipRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  // Lock body scroll when modal is open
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

  // Load receipt image as data URL for cross-origin canvas rendering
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
  const payerEmail = payerMember?.user.email?.endsWith("@billgang.local") ? "" : payerMember?.user.email;
  const payerName = payerMember?.user.display_name || payerEmail || "ผู้จ่ายบิล";
  const payerPromptPay = payerMember?.user.promptpay_number;
  const billDate = formatDate(details.bill.date || details.bill.created_at || new Date().toISOString());

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3000);
  };

  const getTargetNode = () => {
    return format === "story" ? storyRef.current : slipRef.current;
  };

  const handleCopyText = async () => {
    try {
      const text = buildBillShareText({
        details,
        debts,
        payments,
        payerId,
        payerName,
        payerPromptPay,
        billDate,
        total,
      });
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      showToast(t("share.copySummarySuccess"));
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      showToast(t("common.error"));
    }
  };

  const captureImage = async () => {
    const node = getTargetNode();
    const isSlip = format === "slip";
    const safeBillName = details.bill.name.replace(/\s+/g, "_");
    const prefix = isSlip
      ? `bill-${safeBillName}`
      : `billgang-story-${details.bill.id.slice(0, 6)}`;
    return captureElementToOptimizedImage(node, prefix, "#ffffff");
  };

  const handleNativeShare = async () => {
    setGenerating(true);
    try {
      const captured = await captureImage();
      if (!captured) throw new Error("Could not generate image");

      const file = new File([captured.blob], captured.filename, { type: captured.mimeType });

      const billUrl = `${window.location.origin}/bills/${details.bill.id}/summary`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: details.bill.name,
          text: `สรุปบิล ${details.bill.name} ยอดรวม ${money(total)}\n${billUrl}`,
        });
      } else {
        triggerDownload(captured.filename, captured.dataUrl);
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
      const captured = await captureImage();
      if (!captured) throw new Error("Could not generate image");

      triggerDownload(captured.filename, captured.dataUrl);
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
      className="fixed inset-0 z-50 flex items-end justify-center overscroll-contain bg-slate-900/50 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[92dvh] max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-slate-100 shadow-2xl sm:h-auto sm:max-h-[88vh] sm:rounded-2xl">
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300 sm:hidden" />

        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
          <h2 className="m-0 text-sm font-bold text-slate-900">{t("share.modalTitle")}</h2>
          <button
            type="button"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5">
          <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setFormat("slip")}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                format === "slip"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Receipt size={13} />
              แชร์เข้าแชท
            </button>
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                format === "story"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Smartphone size={13} />
              สตอรี่ IG
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div className="my-auto flex w-full justify-center">
            {format === "slip" ? (
              <SlipSharePreview
                refObject={slipRef}
                details={details}
                debts={debts}
                payments={payments}
                subtotal={subtotal}
                vat={vat}
                service={service}
                total={total}
                billDate={billDate}
                payerId={payerId}
                payerName={payerName}
                payerPromptPay={payerPromptPay}
                activeImage={activeImage}
                imageError={imageError}
                onImageError={() => setImageError(true)}
              />
            ) : (
              <StorySharePreview
                refObject={storyRef}
                details={details}
                debts={debts}
                payments={payments}
                subtotal={subtotal}
                vat={vat}
                service={service}
                total={total}
                billDate={billDate}
                payerId={payerId}
                payerName={payerName}
                payerPromptPay={payerPromptPay}
                activeImage={activeImage}
                imageError={imageError}
                onImageError={() => setImageError(true)}
              />
            )}
          </div>

          {toastMessage && (
            <div className="my-2 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1 text-xs font-semibold text-white">
              <Check size={13} />
              {toastMessage}
            </div>
          )}
        </div>

        <div
          className="shrink-0 border-t border-slate-200 bg-white px-4 py-3 sm:px-5"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleNativeShare()}
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              <Share2 size={14} />
              <span>{generating ? t("share.downloading") : t("summary.shareBill")}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleDownloadImage()}
              title={t("paid.saveQr")}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download size={14} />
              <span>{t("common.save")}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={() => void handleCopyText()}
              title={t("share.copySummaryText")}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {copiedText ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedText ? t("common.copied") : t("common.copy")}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/");
              }}
              title={locale === "th" ? "เสร็จสิ้น" : "Done"}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Check size={14} />
              <span>{locale === "th" ? "เสร็จสิ้น" : "Done"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
