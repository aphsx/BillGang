"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { ReceiptCapture } from "@/components/receipt-capture";
import { ErrorMessage, ScreenAppBar } from "@/components/ui";

function ScanReceiptForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);

  async function scanAndCreate(file: File) {
    setScanning(true);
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
      const ocrResult = await api.ocr(createdBillId, file);
      if (ocrResult.items.length === 0) {
        throw new Error("No items were detected. You can add them manually.");
      }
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

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title="Scan Receipt" />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <ReceiptCapture
        onFile={(file) => void scanAndCreate(file)}
        disabled={scanning}
        autoOpenCamera
      />
      {scanning && (
        <div className="mt-4 flex items-center justify-center gap-3 rounded-2xl border border-blue/20 bg-blue/5 px-4 py-4 text-sm font-bold text-blue">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue/25 border-t-blue" />
          Reading receipt...
        </div>
      )}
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
