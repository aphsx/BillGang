"use client";

import { useEffect, useState } from "react";
import { ScanLine, Trash2 } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import type { Bill } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage, Input } from "@/components/ui";

type ParsedItem = { name: string; quantity: number; unit_price: number };

function OcrContent() {
  const { billId } = useParams<{ billId: string }>();
  const [bill, setBill] = useState<Bill | null>(null);
  const [rawText, setRawText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<ParsedItem[]>([]);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  useEffect(() => {
    void api.bill(billId).then((result) => setBill(result.bill)).catch((err) => setError(err.message));
  }, [billId]);

  async function scan(event: React.FormEvent) {
    event.preventDefault();
    if (!rawText && !file) {
      setError("Add receipt text or choose an image first.");
      return;
    }
    setWorking(true);
    setError("");
    try {
      const result = await api.ocr(billId, file || rawText);
      setItems(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read receipt");
    } finally {
      setWorking(false);
    }
  }

  async function confirm() {
    setWorking(true);
    setError("");
    try {
      await Promise.all(items.map((item) => api.addItem(billId, item)));
      window.location.href = `/bills/${billId}/items`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save scanned items");
      setWorking(false);
    }
  }

  function updateItem(index: number, update: Partial<ParsedItem>) {
    setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...update } : item));
  }

  if (!bill) return <div className="grid min-h-screen place-items-center"><span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" /></div>;
  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <BillNav bill={bill} title="Scan Receipt" backHref={`/bills/${billId}/items`} />
      <section className="mx-auto mt-4 w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-4">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-soft text-blue"><ScanLine /></div>
          <div><h2>Receipt Scanner</h2><p className="mb-1 text-xs leading-snug text-muted">ML Kit reads text on-device, then our AI structures it.</p></div>
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <form onSubmit={scan}>
          <div className="max-w-full rounded-xl border border-dashed border-indigo-200 bg-indigo-50 p-6 text-center text-muted"><strong>Receipt image</strong><br /><span>JPG, PNG, or HEIC</span><br /><input className="mt-3 max-w-full" type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] || null)} /></div>
          <div className="mb-4 mt-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="raw-text">Receipt text <span className="text-muted">(optional)</span></label>
            <textarea className="w-full rounded-xl border border-line bg-input px-4 py-3 text-ink outline-none focus:border-blue focus:ring-2 focus:ring-blue/15" id="raw-text" rows={5} value={rawText} onChange={(event) => setRawText(event.target.value)} placeholder={"Pad Thai 120\nTom Yum 180"} />
          </div>
          <Button type="submit" className="min-h-14 w-full" loading={working}><ScanLine size={17} /> Read receipt</Button>
        </form>
        {items.length > 0 && (
          <div className="mt-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4"><div><h3 className="mb-1">Review detected items</h3><p className="mb-1 text-muted">Edit any mistake before adding them to the bill.</p></div><Button onClick={() => setItems([...items, { name: "", quantity: 1, unit_price: 0 }])}>Add row</Button></div>
            <div className="grid gap-2.5">
              {items.map((item, index) => (
                <div className="grid min-w-0 grid-cols-2 items-center gap-3 rounded-2xl border border-line bg-white p-4" key={`${item.name}-${index}`}>
                  <Input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} placeholder="Item name" />
                  <div className="flex items-center gap-1.5">
                    <Input type="number" min="1" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })} />
                    <Input type="number" min="0" step=".01" value={item.unit_price} onChange={(event) => updateItem(index, { unit_price: Number(event.target.value) })} />
                    <button type="button" className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-muted" onClick={() => setItems(items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>
            <Button className="min-h-14 w-full" loading={working} onClick={() => void confirm()}>Add {items.length} items to bill</Button>
          </div>
        )}
      </section>
    </main>
  );
}

export default function OcrPage() { return <Protected><OcrContent /></Protected>; }
