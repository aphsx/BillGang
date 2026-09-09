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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4 backdrop-blur-sm transition-opacity"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-line overflow-hidden animate-in fade-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5 bg-white">
          <div>
            <h2 className="text-sm font-bold text-ink tracking-tight">แชร์สรุปบิล</h2>
            <p className="text-[11px] text-muted">สร้างรูปสลิปสำหรับส่งใน IG, Facebook, หรือ LINE</p>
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
        <div className="flex items-center justify-between px-5 pt-3 pb-2 gap-2 bg-white">
          {/* Format Tabs */}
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
              <Receipt size={14} />
              สลิปแชท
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
              <Smartphone size={14} />
              ไอจีสตอรี่ 9:16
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
                <Sun size={14} />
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
                <Moon size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Preview Area */}
        <div className="flex-1 overflow-y-auto px-5 py-3 text-center bg-bg">
          <div className="flex justify-center py-1">
            {format === "slip" ? (
              /* THEMED SLIP (Clean BillGang Receipt) */
              <div
                ref={slipRef}
                className="w-full max-w-[320px] text-left rounded-2xl bg-white border border-line shadow-sm font-sans p-5 text-ink"
              >
                {/* Header */}
                <div className="flex items-baseline justify-between pb-3 border-b border-line">
                  <span className="text-xs font-black tracking-widest text-blue uppercase">
                    BILLGANG
                  </span>
                  <span className="text-[10px] text-muted tabular-nums font-medium">
                    {billDate}
                  </span>
                </div>

                {/* Bill Title & Grand Total */}
                <div className="py-4 border-b border-dashed border-line">
                  <span className="text-xs text-muted block truncate mb-1">
                    {details.bill.name}
                  </span>
                  <div className="text-3xl font-black tracking-tight text-blue tabular-nums">
                    {money(total)}
                  </div>
                </div>

                {/* Per-person list */}
                <div className="py-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-muted mb-2.5">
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
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                isPayer
                                  ? "bg-blue"
                                  : isConfirmed
                                    ? "bg-success"
                                    : "bg-line"
                              }`}
                            />
                            <span className="truncate text-ink font-medium">
                              {name}
                            </span>
                            {isPayer && (
                              <span className="text-[10px] text-blue bg-soft px-1.5 py-0.2 rounded font-bold shrink-0">
                                ผู้จ่าย
                              </span>
                            )}
                            {isConfirmed && !isPayer && (
                              <span className="text-[10px] text-success font-bold shrink-0">
                                โอนแล้ว
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-ink tabular-nums shrink-0">
                            {money(person.owed)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Charges if any */}
                {(details.bill.vat_pct > 0 || details.bill.service_charge_pct > 0) && (
                  <div className="text-[11px] text-muted border-t border-line pt-2 pb-1 space-y-0.5">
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

                {/* Transfer Info Box */}
                <div className="mt-3 pt-3 border-t border-line">
                  <div className="rounded-xl bg-input p-3 border border-line">
                    <div className="text-[10px] font-bold tracking-widest text-muted uppercase mb-1 flex items-center gap-1">
                      <CreditCard size={11} className="text-blue" /> ช่องทางโอนเงิน
                    </div>
                    <div className="text-xs text-ink font-bold truncate mb-0.5">
                      {payerName}
                    </div>
                    {payerPromptPay ? (
                      <div className="text-xs font-mono font-bold text-blue tracking-wide mt-1">
                        พร้อมเพย์: {payerPromptPay}
                      </div>
                    ) : (
                      <div className="text-[11px] text-muted">
                        สอบถามเลขบัญชีจาก {payerName}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 text-center text-[9px] text-muted font-bold tracking-widest uppercase">
                  billgang.app
                </div>
              </div>
            ) : (
              /* THEMED STORY 9:16 (BillGang Brand Aesthetic) */
              <div
                ref={storyRef}
                className={`w-full max-w-[310px] aspect-[9/16] text-left rounded-3xl p-7 flex flex-col justify-between font-sans shadow-md border ${
                  theme === "dark"
                    ? "bg-[#1c2033] text-white border-white/10"
                    : "bg-[#f6f8fd] text-ink border-line"
                }`}
              >
                {/* 1. Header: Bill Name & Total */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-2">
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

                  <h2
                    className={`text-2xl font-black tracking-tight line-clamp-2 leading-snug ${
                      theme === "dark" ? "text-white" : "text-ink"
                    }`}
                  >
                    {details.bill.name}
                  </h2>

                  <div
                    className={`text-sm mt-1 tabular-nums font-bold ${
                      theme === "dark" ? "text-[#9ca3ff]" : "text-blue"
                    }`}
                  >
                    ยอดรวม {money(total)}
                  </div>
                </div>

                {/* 2. Middle: People & Amounts */}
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
                              theme === "dark" ? "text-slate-100" : "text-ink"
                            }`}
                          >
                            {name}
                          </span>
                          {isPayer && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                theme === "dark"
                                  ? "bg-blue/30 text-[#c7d2fe]"
                                  : "bg-soft text-blue"
                              }`}
                            >
                              ผู้จ่าย
                            </span>
                          )}
                          {isConfirmed && !isPayer && (
                            <span className="text-[10px] text-success font-bold">
                              โอนแล้ว
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-black tabular-nums shrink-0 text-base ${
                            theme === "dark" ? "text-white" : "text-ink"
                          }`}
                        >
                          {money(person.owed)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* 3. Footer: PromptPay & Payer info */}
                <div
                  className={`pt-4 border-t ${
                    theme === "dark" ? "border-white/10" : "border-line"
                  }`}
                >
                  {payerPromptPay ? (
                    <div className="flex items-baseline justify-between">
                      <span
                        className={`text-xs font-medium ${
                          theme === "dark" ? "text-slate-400" : "text-muted"
                        }`}
                      >
                        พร้อมเพย์ ({payerName})
                      </span>
                      <span
                        className={`text-sm font-mono font-black tracking-wider tabular-nums ${
                          theme === "dark" ? "text-[#7e85ff]" : "text-blue"
                        }`}
                      >
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <div
                      className={`text-xs font-medium ${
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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-1 text-xs font-bold text-white shadow-md animate-in fade-in my-1">
              <Check size={13} className="text-success" />
              {toastMessage}
            </div>
          )}
        </div>

        {/* Compact 1-Row Action Bar aligned with BillGang Theme */}
        <div className="border-t border-line bg-white px-5 py-3">
          <div className="flex items-center gap-2">
            {/* Primary Action Button (BillGang Blue) */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleNativeShare()}
              className="flex-1 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue hover:bg-blue-dark text-white text-xs font-bold shadow-sm disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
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
              className="shrink-0 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-xs font-bold text-ink hover:bg-soft/40 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Download size={15} className="shrink-0 text-blue" />
              <span>บันทึก</span>
            </button>

            {/* Copy Text Tool */}
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleCopyText()}
              title="คัดลอกข้อความสรุป"
              className="shrink-0 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3.5 text-xs font-bold text-ink hover:bg-soft/40 disabled:opacity-50 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              {copiedText ? (
                <Check size={15} className="shrink-0 text-success" />
              ) : (
                <Copy size={15} className="shrink-0 text-blue" />
              )}
              <span>{copiedText ? "คัดลอกแล้ว" : "คัดลอก"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
