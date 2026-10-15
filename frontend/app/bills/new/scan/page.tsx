"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { ReceiptCapture } from "@/components/receipt-capture";
import { ErrorMessage, ScreenAppBar } from "@/components/ui";
import { OcrLoading } from "@/components/ocr-loading";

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
      router.push(`/bills/${createdBillId}/items?ocr=processing`);
      const ocrResult = await api.ocr(createdBillId, file);
      if (ocrResult.items.length === 0) {
        throw new Error("No items were detected. You can add them manually.");
      }
      await api.updateBill(createdBillId, {
        name: ocrResult.store_name?.trim() || "Scanned receipt",
        date: ocrResult.date || new Date().toISOString().slice(0, 10),
        vat_pct: ocrResult.vat_pct ?? 0,
        service_charge_pct: ocrResult.service_charge_pct ?? 0,
        receipt_total: ocrResult.total ?? undefined,
      });
      await api.addItem(createdBillId, { items: ocrResult.items });
      router.replace(`/bills/${createdBillId}/items?ocr=done`);
    } catch (err) {
      if (createdBillId) {
        router.replace(`/bills/${createdBillId}/items?ocr=failed`);
      } else {
        setError(err instanceof Error ? err.message : "Could not scan receipt");
        setScanning(false);
      }
    }
  }

  if (scanning) return <OcrLoading />;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title="Scan Receipt" />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <ReceiptCapture
        onFile={(file) => void scanAndCreate(file)}
        onCancel={() => router.back()}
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
