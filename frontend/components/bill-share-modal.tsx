"use client";

import { useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Receipt,
  Share2,
  Smartphone,
  X,
  CreditCard,
  Moon,
  Sun,
} from "lucide-react";
import { toBlob, toPng } from "html-to-image";
import { money, shortDate } from "@/lib/api";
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
  const [format, setFormat] = useState<"slip" | "story">("slip");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const slipRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const payerId = details.bill.paid_by || details.bill.created_by;
  const payerMember = details.members.find((m) => m.user_id === payerId);
  const payerName = payerMember?.user.display_name || payerMember?.user.email || "ผู้จ่ายบิล";
  const payerPromptPay = payerMember?.user.promptpay_number;
  const billDate = shortDate(details.bill.date || details.bill.created_at || new Date().toISOString());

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

  const captureImageBlob = async (): Promise<Blob | null> => {
    const node = getTargetNode();
    if (!node) return null;

    return await toBlob(node, {
      pixelRatio: 2.5,
      cacheBust: true,
      quality: 0.95,
    });
  };

  const captureImageDataUrl = async (): Promise<string | null> => {
    const node = getTargetNode();
    if (!node) return null;

    return await toPng(node, {
      pixelRatio: 2.5,
      cacheBust: true,
      quality: 0.95,
    });
  };

  const handleNativeShare = async () => {
    setGenerating(true);
    try {
      const blob = await captureImageBlob();
      if (!blob) throw new Error("ไม่สามารถสร้างรูปภาพได้");

      const filename = `billgang-${format}-${details.bill.id.slice(0, 6)}.png`;
      const file = new File([blob], filename, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: details.bill.name,
          text: `สรุปบิล ${details.bill.name} ยอดรวม ${money(total)}`,
        });
      } else {
        await handleDownloadImage();
        showToast("บันทึกรูปภาพเรียบร้อย");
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
      const dataUrl = await captureImageDataUrl();
      if (!dataUrl) throw new Error("ไม่สามารถสร้างรูปภาพได้");

      const link = document.createElement("a");
      link.download = `bill-${details.bill.name.replace(/\s+/g, "_")}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast("บันทึกรูปภาพสำเร็จ");
    } catch (err) {
      console.error("Download error:", err);
      showToast("ไม่สามารถดาวน์โหลดรูปได้");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4 backdrop-blur-sm transition-opacity"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-xl overflow-hidden animate-in fade-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900 tracking-tight">แชร์สรุปบิล</h2>
            <p className="text-[11px] text-neutral-400">สร้างรูปสลิปสำหรับส่งใน IG, Facebook, หรือ LINE</p>
          </div>
          <button
            type="button"
            className="grid h-7 w-7 place-items-center rounded-full bg-neutral-100 text-neutral-500 hover:text-neutral-900 transition-colors"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Controls: Format & Theme Switcher */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2 gap-2">
          {/* Format Tabs */}
          <div className="flex items-center rounded-xl bg-neutral-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFormat("slip")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-all ${
                format === "slip"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              <Receipt size={13} />
              สลิปแชท
            </button>
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-all ${
                format === "story"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              <Smartphone size={13} />
              ไอจีสตอรี่ 9:16
            </button>
          </div>

          {/* Theme Toggle (Light / Dark) for Story */}
          {format === "story" && (
            <div className="flex items-center rounded-xl bg-neutral-100 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`grid h-7 w-7 place-items-center rounded-lg transition-all ${
                  theme === "light"
                    ? "bg-white text-neutral-900 shadow-sm"
                    : "text-neutral-400 hover:text-neutral-900"
                }`}
                title="ธีมสว่าง"
              >
                <Sun size={14} />
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`grid h-7 w-7 place-items-center rounded-lg transition-all ${
                  theme === "dark"
                    ? "bg-neutral-900 text-white shadow-sm"
                    : "text-neutral-400 hover:text-neutral-900"
                }`}
                title="ธีมมืด"
              >
                <Moon size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Preview Area */}
        <div className="flex-1 overflow-y-auto px-5 py-2 text-center bg-neutral-50/50">
          <div className="flex justify-center py-2">
            {format === "slip" ? (
              /* MINIMAL SLIP (Clean, understated Tokyo/Nordic café receipt) */
              <div
                ref={slipRef}
                className="w-full max-w-[320px] text-left rounded-2xl bg-white border border-neutral-200/90 shadow-sm font-sans p-5 text-neutral-900"
              >
                {/* Minimal Header */}
                <div className="flex items-baseline justify-between pb-3 border-b border-neutral-100">
                  <span className="text-[11px] font-semibold tracking-widest text-neutral-400 uppercase">
                    BILLGANG
                  </span>
                  <span className="text-[10px] text-neutral-400 tabular-nums">
                    {billDate}
                  </span>
                </div>

                {/* Bill Title & Grand Total */}
                <div className="py-4 border-b border-dashed border-neutral-200">
                  <span className="text-xs text-neutral-500 block truncate mb-1">
                    {details.bill.name}
                  </span>
                  <div className="text-3xl font-bold tracking-tight text-neutral-900 tabular-nums">
                    {money(total)}
                  </div>
                </div>

                {/* Per-person list */}
                <div className="py-3">
                  <div className="text-[10px] font-medium uppercase tracking-widest text-neutral-400 mb-2">
                    ยอดชำระรายบุคคล
                  </div>
                  <div className="space-y-2">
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
                          className="flex items-baseline justify-between text-xs py-0.5"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 pr-2 truncate">
                            <span
                              className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                                isPayer
                                  ? "bg-neutral-900"
                                  : isConfirmed
                                    ? "bg-emerald-500"
                                    : "bg-neutral-300"
                              }`}
                            />
                            <span className="truncate text-neutral-800 font-normal">
                              {name}
                            </span>
                            {isPayer && (
                              <span className="text-[10px] text-neutral-400 font-light">
                                (ผู้จ่าย)
                              </span>
                            )}
                          </div>
                          <span className="font-semibold text-neutral-900 tabular-nums shrink-0">
                            {money(person.owed)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Charges if any */}
                {(details.bill.vat_pct > 0 || details.bill.service_charge_pct > 0) && (
                  <div className="text-[11px] text-neutral-400 border-t border-neutral-100 pt-2 pb-1 space-y-0.5">
                    <div className="flex justify-between">
                      <span>ยอดอาหาร</span>
                      <span className="tabular-nums">{money(subtotal)}</span>
                    </div>
                    {details.bill.service_charge_pct > 0 && (
                      <div className="flex justify-between">
                        <span>Service Charge ({details.bill.service_charge_pct}%)</span>
                        <span className="tabular-nums">{money(service)}</span>
                      </div>
                    )}
                    {details.bill.vat_pct > 0 && (
                      <div className="flex justify-between">
                        <span>VAT ({details.bill.vat_pct}%)</span>
                        <span className="tabular-nums">{money(vat)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Minimal Transfer Info */}
                <div className="mt-3 pt-3 border-t border-neutral-100">
                  <div className="rounded-xl bg-neutral-50 p-3 border border-neutral-100">
                    <div className="text-[10px] font-medium tracking-widest text-neutral-400 uppercase mb-1 flex items-center gap-1">
                      <CreditCard size={11} /> ช่องทางโอนเงิน
                    </div>
                    <div className="text-xs text-neutral-800 font-medium truncate mb-0.5">
                      {payerName}
                    </div>
                    {payerPromptPay ? (
                      <div className="text-xs font-mono font-semibold text-neutral-900 tracking-wide mt-1">
                        พร้อมเพย์: {payerPromptPay}
                      </div>
                    ) : (
                      <div className="text-[11px] text-neutral-400">
                        สอบถามเลขบัญชีจาก {payerName}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 text-center text-[9px] text-neutral-300 tracking-widest uppercase">
                  billgang.app
                </div>
              </div>
            ) : (
              /* REDESIGNED MINIMAL STORY 9:16 (Clean, Direct, No Nested Boxes) */
              <div
                ref={storyRef}
                className={`w-full max-w-[310px] aspect-[9/16] text-left rounded-3xl p-7 flex flex-col justify-between font-sans shadow-md ${
                  theme === "dark"
                    ? "bg-[#09090b] text-white"
                    : "bg-white text-neutral-900 border border-neutral-200"
                }`}
              >
                {/* 1. Header: Bill Name & Total */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span
                      className={`font-semibold tracking-widest uppercase ${
                        theme === "dark" ? "text-neutral-500" : "text-neutral-400"
                      }`}
                    >
                      BILLGANG
                    </span>
                    <span
                      className={`tabular-nums ${
                        theme === "dark" ? "text-neutral-500" : "text-neutral-400"
                      }`}
                    >
                      {billDate}
                    </span>
                  </div>

                  <h2
                    className={`text-2xl font-bold tracking-tight line-clamp-2 leading-snug ${
                      theme === "dark" ? "text-white" : "text-neutral-900"
                    }`}
                  >
                    {details.bill.name}
                  </h2>

                  <div
                    className={`text-sm mt-1 tabular-nums font-medium ${
                      theme === "dark" ? "text-neutral-400" : "text-neutral-500"
                    }`}
                  >
                    ยอดรวม {money(total)}
                  </div>
                </div>

                {/* 2. Middle: People & Amounts (Clean list, no nested cards) */}
                <div className="my-auto py-5 space-y-3.5">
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
                        className="flex items-center justify-between text-sm"
                      >
                        <div className="flex items-center gap-2 min-w-0 pr-2 truncate">
                          <span
                            className={`truncate font-medium ${
                              theme === "dark" ? "text-neutral-100" : "text-neutral-800"
                            }`}
                          >
                            {name}
                          </span>
                          {isPayer && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-normal ${
                                theme === "dark"
                                  ? "bg-neutral-800 text-neutral-400"
                                  : "bg-neutral-100 text-neutral-500"
                              }`}
                            >
                              ผู้จ่าย
                            </span>
                          )}
                          {isConfirmed && !isPayer && (
                            <span className="text-[10px] text-emerald-500 font-medium">
                              โอนแล้ว
                            </span>
                          )}
                        </div>
                        <span className="font-bold tabular-nums shrink-0 text-base">
                          {money(person.owed)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* 3. Footer: PromptPay & Payer info */}
                <div
                  className={`pt-4 border-t ${
                    theme === "dark" ? "border-neutral-800/90" : "border-neutral-100"
                  }`}
                >
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between">
                      <span
                        className={`text-xs ${
                          theme === "dark" ? "text-neutral-400" : "text-neutral-500"
                        }`}
                      >
                        พร้อมเพย์ ({payerName})
                      </span>
                      <span className="text-sm font-mono font-bold tracking-wider tabular-nums">
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`text-xs ${
                        theme === "dark" ? "text-neutral-400" : "text-neutral-500"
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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-1 text-xs font-medium text-white shadow-md animate-in fade-in my-1">
              <Check size={13} className="text-emerald-400" />
              {toastMessage}
            </div>
          )}
        </div>

        {/* Compact 1-Row Action Bar (No wrapping, not bulky) */}
        <div className="border-t border-neutral-100 bg-white px-5 py-3">
          <div className="flex items-center gap-2">
            {/* Primary Action Button */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleNativeShare()}
              className="flex-1 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-neutral-900 px-3 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Share2 size={15} className="shrink-0" />
              <span>แชร์รูปบิล</span>
            </button>

            {/* Save Image Tool */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleDownloadImage()}
              title="บันทึกรูปภาพ"
              className="shrink-0 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Download size={15} className="shrink-0" />
              <span>บันทึก</span>
            </button>

            {/* Copy Text Tool */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleCopyText()}
              title="คัดลอกข้อความสรุป"
              className="shrink-0 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              {copiedText ? (
                <Check size={15} className="shrink-0 text-emerald-600" />
              ) : (
                <Copy size={15} className="shrink-0" />
              )}
              <span>{copiedText ? "คัดลอกแล้ว" : "คัดลอก"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
