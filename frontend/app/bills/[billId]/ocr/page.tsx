"use client";

import { useState } from "react";
import { ScanLine } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { ReceiptCapture } from "@/components/receipt-capture";
import { ErrorMessage } from "@/components/ui";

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

  if (working) {
    return (
      <main className="fixed inset-0 z-50 grid min-h-screen place-items-center bg-bg px-5">
        <section
          className="w-full max-w-sm rounded-3xl border border-line bg-white p-6 text-center shadow-xl"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="ocr-loading-title"
        >
          <span className="mx-auto mb-5 grid h-16 w-16 animate-pulse place-items-center rounded-full bg-soft text-blue">
            <ScanLine size={30} />
          </span>
          <h2 id="ocr-loading-title">Reading receipt...</h2>
          <p className="mt-2 text-sm text-muted">Please wait while we process your image.</p>
        </section>
      </main>
    );
  }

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
