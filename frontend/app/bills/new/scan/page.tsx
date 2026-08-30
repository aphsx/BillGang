"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { ReceiptCapture } from "@/components/receipt-capture";
import { ErrorMessage, ScreenAppBar } from "@/components/ui";

const OCR_STEPS = [
  "Preparing receipt image",
  "Reading receipt text",
  "Organizing items and prices",
];

function ScanReceiptForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [ocrStep, setOcrStep] = useState(0);

  async function scanAndCreate(file: File) {
    setScanning(true);
    setOcrStep(0);
    setError("");
    let createdBillId: string | null = null;

    try {
      const result = await api.createBill({
        name: "Scanned receipt",
        date: new Date().toISOString().slice(0, 10),
        service_charge_pct: 0,
        vat_pct: 0,
      });
      createdBillId = result.bill.id;
      setOcrStep(1);
      const ocrResult = await api.ocr(createdBillId, file);
      if (ocrResult.items.length === 0) {
        throw new Error("No items were detected. You can add them manually.");
      }
      setOcrStep(2);
      const itemSubtotal = ocrResult.items.reduce(
        (sum, item) => sum + item.quantity * item.unit_price,
        0,
      );
      const receiptTotal = ocrResult.total ?? undefined;
      const chargesIncluded =
        receiptTotal !== undefined && Math.abs(receiptTotal - itemSubtotal) <= 0.02;
      window.sessionStorage.setItem(
        `billgang:ocr-draft:${createdBillId}`,
        JSON.stringify({
          bill: {
            name: ocrResult.store_name?.trim() || "Scanned receipt",
            date: ocrResult.date || new Date().toISOString().slice(0, 10),
            vat_pct: ocrResult.vat_pct ?? 0,
            service_charge_pct: ocrResult.service_charge_pct ?? 0,
            receipt_total: receiptTotal,
            charges_included: chargesIncluded,
          },
          items: ocrResult.items,
        }),
      );
      router.replace(`/bills/${createdBillId}/items?ocr=review`);
    } catch (err) {
      if (createdBillId) {
        router.replace(`/bills/${createdBillId}/items?ocr=failed`);
      } else {
        setError(err instanceof Error ? err.message : "Could not scan receipt");
        setScanning(false);
      }
    }
  }

  if (scanning) {
    return (
      <main className="fixed inset-0 z-50 grid min-h-screen place-items-center bg-bg px-5">
        <section
          className="w-full max-w-sm rounded-3xl border border-line bg-white p-6 text-center shadow-xl"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="ocr-loading-title"
        >
          <span className="mx-auto mb-5 grid h-16 w-16 animate-pulse place-items-center rounded-full bg-soft text-blue">
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-blue/25 border-t-blue" />
          </span>
          <h2 id="ocr-loading-title">Reading receipt...</h2>
          <p className="mt-2 text-sm text-muted">Please wait while we process your image.</p>
          <div className="mt-6 grid gap-2 text-left">
            {OCR_STEPS.map((step, index) => (
              <div
                className={`rounded-xl px-3 py-2 text-sm transition-colors ${
                  index === ocrStep ? "bg-indigo-50 font-bold text-blue" : "text-muted"
                }`}
                key={step}
              >
                <span className="mr-2 inline-block w-4 text-center">
                  {index === ocrStep ? "•" : index < ocrStep ? "✓" : "○"}
                </span>
                {step}
              </div>
            ))}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title="Scan Receipt" />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <ReceiptCapture
        onFile={(file) => void scanAndCreate(file)}
        disabled={scanning}
        autoOpenCamera
      />
    </main>
  );
}

export default function ScanReceiptPage() {
  return (
    <Protected>
      <ScanReceiptForm />
    </Protected>
  );
}
