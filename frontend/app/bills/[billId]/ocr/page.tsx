"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { ReceiptCapture } from "@/components/receipt-capture";
import { ErrorMessage } from "@/components/ui";
import { OcrLoading } from "@/components/ocr-loading";

function OcrContent() {
  const { billId } = useParams<{ billId: string }>();
  const router = useRouter();
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  async function scan(file: File) {
    setWorking(true);
    setError("");
    try {
      const result = await api.ocr(billId, file);
      if (result.items.length === 0) {
        throw new Error("No items were detected. You can add them manually.");
      }
      await api.addItem(billId, { items: result.items });
      router.replace(`/bills/${billId}/items?ocr=done`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read receipt");
      setWorking(false);
    }
  }

  if (working) return <OcrLoading />;

  return (
    <main className="min-h-screen bg-bg">
      {error && <div className="mx-auto max-w-md px-5 pt-4"><ErrorMessage>{error}</ErrorMessage></div>}
      <ReceiptCapture
        onFile={(file) => void scan(file)}
        onCancel={() => router.back()}
        disabled={working}
        autoOpenCamera
      />
    </main>
  );
}

export default function OcrPage() { return <Protected><OcrContent /></Protected>; }
