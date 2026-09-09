"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  CreditCard,
  Download,
  Receipt,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { toBlob, toPng } from "html-to-image";
import { money, shortDate } from "@/lib/api";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";
import { Button } from "@/components/ui";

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
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Hidden/DOM capture containers
  const slipRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const payerId = details.bill.paid_by || details.bill.created_by;
  const payerMember = details.members.find((m) => m.user_id === payerId);
  const payerName = payerMember?.user.display_name || payerMember?.user.email || "เพื่อนในแก๊ง";
  const payerPromptPay = payerMember?.user.promptpay_number;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const getTargetNode = () => {
    return format === "story" ? storyRef.current : slipRef.current;
  };

  // Generate clean shareable text for pasting in IG DM / LINE / Messenger
  const buildShareText = () => {
    const lines = [
      `🧾 สรุปยอดบิล: ${details.bill.name}`,
      `📅 วันที่: ${shortDate(details.bill.date || details.bill.created_at || new Date().toISOString())}`,
      `💰 ยอดรวมทั้งสิ้น: ${money(total)}`,
      "",
      "👥 สรุปยอดแต่ละคน:",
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
      const tag = isPayer ? "👑 ผู้จ่าย" : isConfirmed ? "✅ โอนแล้ว" : "⏳ รอโอน";
      lines.push(`• ${name}: ${money(person.owed)} (${tag})`);
    });

    lines.push("");
    lines.push(`💳 โอนให้: ${payerName}`);
    if (payerPromptPay) {
      lines.push(`📱 พร้อมเพย์: ${payerPromptPay}`);
    }
    if (typeof window !== "undefined") {
      lines.push(`🔗 ดูบิลออนไลน์: ${window.location.href}`);
    }
    lines.push("");
    lines.push("สร้างสรุปบิลโดย BillGang ⚡");

    return lines.join("\n");
  };

  const handleCopyText = async () => {
    try {
      const text = buildShareText();
      await navigator.clipboard.writeText(text);
      setCopiedText(true);
      showToast("คัดลอกข้อความสรุปแล้ว! วางในแชท IG หรือแชทกลุ่มได้เลย");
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

  // Direct Web Share (Opens Native iOS / Android Share Sheet)
  const handleNativeShare = async () => {
    setGenerating(true);
    try {
      const blob = await captureImageBlob();
      if (!blob) {
        throw new Error("ไม่สามารถสร้างรูปภาพได้");
      }

      const filename = `billgang-${format}-${details.bill.id.slice(0, 6)}.png`;
      const file = new File([blob], filename, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `สรุปบิล: ${details.bill.name}`,
          text: `สรุปยอดบิล ${details.bill.name} ยอดรวม ${money(total)} โอนให้ ${payerName}`,
        });
        showToast("เปิดหน้าต่างแชร์สำเร็จ!");
      } else {
        // Fallback: download image and copy text
        await handleDownloadImage();
        showToast("เบราว์เซอร์ไม่รองรับแชร์ตรง ดาวน์โหลดรูปให้แล้ว!");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error("Share error:", err);
        // Fallback to download
        await handleDownloadImage();
      }
    } finally {
      setGenerating(false);
    }
  };

  // Download image directly
  const handleDownloadImage = async () => {
    setGenerating(true);
    try {
      const dataUrl = await captureImageDataUrl();
      if (!dataUrl) {
        throw new Error("ไม่สามารถสร้างรูปภาพได้");
      }

      const link = document.createElement("a");
      link.download = `billgang-${format}-${details.bill.name.replace(/\s+/g, "_")}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast("บันทึกรูปภาพเรียบร้อยแล้ว!");
    } catch (err) {
      console.error("Download error:", err);
      showToast("ไม่สามารถดาวน์โหลดรูปได้ โปรดลองแตะค้างที่รูปภาพ");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4 backdrop-blur-sm transition-opacity"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-[32px] sm:rounded-[32px] bg-white shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue/10 text-blue">
              <Share2 size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink leading-tight">แชร์สรุปบิลให้เพื่อน</h2>
              <p className="text-xs text-muted">ส่งเข้า IG, Facebook, หรือ LINE ได้เลย</p>
            </div>
          </div>
          <button
            type="button"
            className="grid h-8 w-8 place-items-center rounded-full bg-soft text-muted hover:text-ink transition-colors"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Format Selector Tabs */}
        <div className="px-5 pt-3 pb-2">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFormat("slip")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-all ${
                format === "slip"
                  ? "bg-white text-blue shadow-sm"
                  : "text-slate-600 hover:text-ink"
              }`}
            >
              <Receipt size={15} />
              สลิปแชท (Slip)
            </button>
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-all ${
                format === "story"
                  ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-ink"
              }`}
            >
              <Smartphone size={15} />
              ไอจีสตอรี่ (Story 9:16)
            </button>
          </div>
        </div>

        {/* Scrollable Preview Area */}
        <div className="flex-1 overflow-y-auto px-5 py-3 text-center">
          <p className="mb-2 text-[11px] text-muted">
            {format === "slip"
              ? "เหมาะสำหรับส่งใน IG Direct, Messenger, LINE แชทกลุ่ม"
              : "สัดส่วน 9:16 สีสันพรีเมียม โพสต์ลง IG Stories ได้ทันที"}
          </p>

          {/* Visual Card Display */}
          <div className="flex justify-center pb-2">
            {format === "slip" ? (
              /* SLIP PREVIEW */
              <div
                ref={slipRef}
                className="w-full max-w-[340px] text-left rounded-2xl bg-white border border-slate-200 shadow-md overflow-hidden font-sans p-5"
                style={{
                  boxShadow: "0 10px 25px -5px rgba(0,0,0,0.07), 0 8px 10px -6px rgba(0,0,0,0.05)",
                }}
              >
                {/* Brand & Header */}
                <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue text-white font-black text-xs">
                      BG
                    </span>
                    <span className="font-extrabold text-blue tracking-tight text-sm">BillGang</span>
                  </div>
                  <span className="text-[10px] font-medium text-slate-400">
                    {shortDate(details.bill.date || details.bill.created_at || new Date().toISOString())}
                  </span>
                </div>

                {/* Bill Name & Total */}
                <div className="mb-3 text-center py-2 bg-slate-50/80 rounded-xl px-3 border border-slate-100">
                  <h3 className="text-sm font-bold text-slate-800 line-clamp-1 mb-0.5">{details.bill.name}</h3>
                  <div className="text-2xl font-black text-blue tracking-tight">
                    {money(total)}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {details.members.length} สมาชิก • {details.items.length} รายการ
                  </div>
                </div>

                {/* Per person breakdown */}
                <div className="mb-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-2 uppercase tracking-wider">
                    <span>ใครจ่ายเท่าไหร่</span>
                    <span>ยอดที่ต้องจ่าย</span>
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
                          className="flex items-center justify-between text-xs py-1 border-b border-slate-100 last:border-0"
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-50 text-[10px] font-bold text-blue">
                              {name.slice(0, 1).toUpperCase()}
                            </span>
                            <div className="truncate">
                              <span className="font-semibold text-slate-800 block truncate leading-tight">
                                {name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {isPayer ? "👑 ผู้จ่ายบิล" : isConfirmed ? "✅ โอนแล้ว" : "⏳ รอโอน"}
                              </span>
                            </div>
                          </div>
                          <span className="font-bold text-slate-900 shrink-0">
                            {money(person.owed)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bill details subtotal/vat/service if applicable */}
                {(details.bill.vat_pct > 0 || details.bill.service_charge_pct > 0) && (
                  <div className="text-[10px] text-slate-500 border-t border-slate-100 pt-2 mb-3 space-y-0.5">
                    <div className="flex justify-between">
                      <span>ยอดอาหาร</span>
                      <span>{money(subtotal)}</span>
                    </div>
                    {details.bill.service_charge_pct > 0 && (
                      <div className="flex justify-between">
                        <span>Service Charge ({details.bill.service_charge_pct}%)</span>
                        <span>{money(service)}</span>
                      </div>
                    )}
                    {details.bill.vat_pct > 0 && (
                      <div className="flex justify-between">
                        <span>VAT ({details.bill.vat_pct}%)</span>
                        <span>{money(vat)}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* PromptPay & Payer Card */}
                <div className="rounded-xl bg-blue/5 border border-blue/20 p-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-blue uppercase flex items-center gap-1">
                      <CreditCard size={11} /> ข้อมูลการโอนเงิน
                    </span>
                    <span className="text-[10px] font-bold text-slate-700 truncate max-w-[120px]">
                      {payerName}
                    </span>
                  </div>
                  {payerPromptPay ? (
                    <div className="flex items-center justify-between bg-white rounded-lg px-2.5 py-1.5 border border-blue/15">
                      <span className="text-[11px] text-slate-500 font-medium">พร้อมเพย์</span>
                      <span className="text-xs font-mono font-bold text-blue tracking-wide">
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500">
                      กรุณาสอบถามเลขบัญชีจาก {payerName}
                    </p>
                  )}
                </div>

                {/* Footer tear decoration */}
                <div className="mt-3 text-center text-[9px] text-slate-400 tracking-wider">
                  BILLGANG • THE FAIREST WAY TO SETTLE UP
                </div>
              </div>
            ) : (
              /* STORY PREVIEW 9:16 */
              <div
                ref={storyRef}
                className="w-full max-w-[320px] aspect-[9/16] text-left rounded-3xl p-5 flex flex-col justify-between relative overflow-hidden font-sans text-white shadow-xl"
                style={{
                  background: "linear-gradient(145deg, #1e1b4b 0%, #312e81 45%, #4338ca 100%)",
                }}
              >
                {/* Background Glow Orbs */}
                <div
                  className="absolute -top-12 -right-12 h-36 w-36 rounded-full bg-pink-500/20 blur-2xl pointer-events-none"
                  aria-hidden="true"
                />
                <div
                  className="absolute -bottom-12 -left-12 h-36 w-36 rounded-full bg-indigo-400/25 blur-2xl pointer-events-none"
                  aria-hidden="true"
                />

                {/* Story Top Bar */}
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-2">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold backdrop-blur-md">
                      <Sparkles size={12} className="text-amber-300" />
                      <span>BillGang Split</span>
                    </div>
                    <span className="text-[10px] font-medium text-white/70">
                      {shortDate(details.bill.date || details.bill.created_at || new Date().toISOString())}
                    </span>
                  </div>

                  <div className="mt-1">
                    <span className="inline-block text-[10px] uppercase font-bold tracking-widest text-indigo-200">
                      บิลมื้อนี้หารแล้วนะ 💸
                    </span>
                    <h3 className="text-xl font-black text-white leading-snug line-clamp-1 mt-0.5">
                      {details.bill.name}
                    </h3>
                  </div>
                </div>

                {/* Center Hero Card */}
                <div className="relative z-10 my-auto rounded-2xl bg-white/10 p-3.5 backdrop-blur-md border border-white/20 shadow-lg">
                  <div className="text-center pb-2 border-b border-white/15">
                    <span className="text-[10px] text-white/70 font-medium">ยอดรวมทั้งบิล</span>
                    <div className="text-2xl font-black text-white tracking-tight">
                      {money(total)}
                    </div>
                  </div>

                  {/* Top Members */}
                  <div className="pt-2 space-y-1.5 max-h-[160px] overflow-hidden">
                    {debts.per_person.slice(0, 5).map((person) => {
                      const isPayer = person.user_id === payerId;
                      const name = person.user?.display_name || person.user?.email || "สมาชิก";

                      return (
                        <div
                          key={person.user_id}
                          className="flex items-center justify-between text-xs py-1 border-b border-white/10 last:border-0"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 pr-1">
                            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20 text-[9px] font-bold">
                              {name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="text-xs font-semibold text-white truncate max-w-[100px]">
                              {name}
                            </span>
                            {isPayer && (
                              <span className="rounded bg-amber-400/30 px-1 text-[9px] font-bold text-amber-200">
                                Payer
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-indigo-100 text-xs shrink-0">
                            {money(person.owed)}
                          </span>
                        </div>
                      );
                    })}
                    {debts.per_person.length > 5 && (
                      <div className="text-center text-[10px] text-white/60 pt-0.5">
                        + อีก {debts.per_person.length - 5} คน
                      </div>
                    )}
                  </div>
                </div>

                {/* Story Bottom Transfer Box */}
                <div className="relative z-10 rounded-2xl bg-white text-slate-900 p-3 shadow-xl">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold text-blue flex items-center gap-1">
                      <CreditCard size={12} /> โอนเงินเข้า
                    </span>
                    <span className="font-bold text-slate-800 truncate max-w-[120px]">
                      {payerName}
                    </span>
                  </div>
                  {payerPromptPay ? (
                    <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-2.5 py-1.5 border border-indigo-100">
                      <span className="text-[10px] font-bold text-slate-600">พร้อมเพย์</span>
                      <span className="text-xs font-mono font-black text-blue tracking-wide">
                        {payerPromptPay}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 text-center py-1">
                      สอบถามเลขบัญชี/พร้อมเพย์ได้จาก {payerName}
                    </div>
                  )}
                  <div className="mt-1.5 text-center text-[9px] font-medium text-slate-400">
                    โอนแล้วส่งสลิปให้ {payerName} ด้วยน้า 💖
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* In-app Browser Long Press Tip */}
          <div className="mx-auto max-w-[340px] rounded-xl bg-amber-50/80 px-3 py-2 text-left text-[11px] text-amber-800 flex items-start gap-2 border border-amber-200/60 mb-2">
            <AlertCircle size={14} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              <strong>ทริคสำหรับ IG/Facebook:</strong> หากกดแชร์แล้วไม่ขึ้นแอป สามารถกด <strong>&quot;บันทึกรูปภาพ&quot;</strong> หรือแตะค้างที่รูปเพื่อ Save เข้าเครื่องได้ทันที
            </span>
          </div>

          {/* Toast feedback */}
          {toastMessage && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-bold text-white shadow-lg animate-in fade-in">
              <Check size={14} className="text-emerald-400" />
              {toastMessage}
            </div>
          )}
        </div>

        {/* Action Buttons Footer */}
        <div className="border-t border-line/60 bg-slate-50/80 p-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* Native Share button */}
            <Button
              className="sm:col-span-1 bg-gradient-to-r from-blue to-indigo-600 hover:from-blue-dark hover:to-indigo-700 text-white min-h-12 shadow-md shadow-blue/20"
              loading={generating}
              onClick={() => void handleNativeShare()}
            >
              <Share2 size={16} />
              แชร์เข้า IG / โซเชียล
            </Button>

            {/* Save PNG Button */}
            <Button
              variant="ghost"
              className="border-slate-300 bg-white text-slate-700 hover:bg-slate-100 min-h-12"
              loading={generating}
              onClick={() => void handleDownloadImage()}
            >
              <Download size={16} />
              บันทึกรูปภาพ
            </Button>

            {/* Copy Text Summary */}
            <Button
              variant="ghost"
              className="border-slate-300 bg-white text-slate-700 hover:bg-slate-100 min-h-12"
              onClick={() => void handleCopyText()}
            >
              {copiedText ? <Check size={16} className="text-success" /> : <Copy size={16} />}
              {copiedText ? "คัดลอกแล้ว!" : "คัดลอกข้อความ"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
