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

const PAPER = "#fbfaf6";
const PAPER_SHADE = "#efece4";
const INK = "#23211e";
const DESK = "#dedbd3";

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
    return captureElementToOptimizedImage(node, prefix, PAPER);
  };

  const handleNativeShare = async () => {
    setGenerating(true);
    try {
      const captured = await captureImage();
      if (!captured) throw new Error("Could not generate image");

      const file = new File([captured.blob], captured.filename, { type: captured.mimeType });

      const summaryUrl = `${window.location.origin}/bills/${details.bill.id}/summary`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: details.bill.name,
          text: `สรุปบิล ${details.bill.name} ยอดรวม ${money(total)}\n${summaryUrl}`,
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
            <button
              type="button"
              onClick={() => setFormat("slip")}
              style={tabBtn(format === "slip")}
            >
              <Receipt size={13} />
              แชร์เข้าแชท
            </button>
            <button
              type="button"
              onClick={() => setFormat("story")}
              style={tabBtn(format === "story")}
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
