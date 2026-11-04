import { toCanvas } from "html-to-image";
import { money } from "@/lib/api";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";

export interface CapturedResult {
  dataUrl: string;
  blob: Blob;
  filename: string;
  mimeType: string;
  sizeKb: number;
}

export function formatPromptPay(val?: string | null): string {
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

export interface BuildShareTextParams {
  details: BillDetails;
  debts: DebtSummary;
  payments: Payment[];
  payerId: string;
  payerName: string;
  payerPromptPay?: string | null;
  billDate: string;
  total: number;
}

export function buildBillShareText({
  details,
  debts,
  payments,
  payerId,
  payerName,
  payerPromptPay,
  billDate,
  total,
}: BuildShareTextParams): string {
  const lines = [
    `สรุปยอดบิล: ${details.bill.name}`,
    `วันที่: ${billDate}`,
    `ยอดรวม: ${money(total)}`,
    "",
    "รายชื่อและยอดที่ต้องชำระ:",
  ];

  debts.per_person.forEach((person) => {
    const email = person.user?.email?.endsWith("@billgang.local") ? "" : person.user?.email;
    const name = person.user?.display_name || email || "สมาชิก";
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
    lines.push(`พร้อมเพย์: ${formatPromptPay(payerPromptPay)}`);
  }
  if (typeof window !== "undefined") {
    lines.push(`ลิงก์บิล: ${window.location.origin}/bills/${details.bill.id}/summary`);
  }

  return lines.join("\n");
}

export async function captureElementToOptimizedImage(
  node: HTMLElement | null,
  filenamePrefix: string,
  backgroundColor = "#fbfaf6",
): Promise<CapturedResult | null> {
  if (!node) return null;

  try {
    const canvas = await toCanvas(node, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor,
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
    const safePrefix = filenamePrefix.replace(/\s+/g, "_");
    const filename = `${safePrefix}.${ext}`;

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
}

export function triggerDownload(filename: string, dataUrl: string): void {
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
