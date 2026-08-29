"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ScanLine, Trash2 } from "lucide-react";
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

  if (!bill) return <div className="screen-center"><span className="spinner" /></div>;
  return (
    <main className="page">
      <BillNav bill={bill} />
      <section className="card form-card" style={{ width: "min(680px,100%)" }}>
        <Link className="muted" href={`/bills/${billId}/items`}><ArrowLeft size={15} /> Back to items</Link>
        <div className="auth-heading" style={{ marginTop: 26 }}>
          <div className="stat-icon" style={{ margin: "0 auto 18px" }}><ScanLine /></div>
          <h2>Scan a receipt</h2>
          <p className="muted">Upload a receipt image or paste text copied from a receipt. Review everything before saving.</p>
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <form onSubmit={scan}>
          <div className="dropzone"><strong>Receipt image</strong><br /><span>JPG, PNG, or HEIC</span><br /><input type="file" accept="image/*" onChange={(event) => setFile(event.target.files?.[0] || null)} /></div>
          <div className="field" style={{ marginTop: 18 }}>
            <label htmlFor="raw-text">Receipt text <span className="muted">(optional)</span></label>
            <textarea id="raw-text" rows={5} value={rawText} onChange={(event) => setRawText(event.target.value)} placeholder={"Pad Thai 120\nTom Yum 180"} />
          </div>
          <Button type="submit" className="button-large" loading={working}><ScanLine size={17} /> Read receipt</Button>
        </form>
        {items.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <div className="section-head"><div><h3>Review detected items</h3><p className="muted">Edit any mistake before adding them to the bill.</p></div><Button onClick={() => setItems([...items, { name: "", quantity: 1, unit_price: 0 }])}>Add row</Button></div>
            <div className="item-list">
              {items.map((item, index) => (
                <div className="item-row" key={`${item.name}-${index}`}>
                  <Input value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} placeholder="Item name" />
                  <div className="item-controls">
                    <Input type="number" min="1" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })} />
                    <Input type="number" min="0" step=".01" value={item.unit_price} onChange={(event) => updateItem(index, { unit_price: Number(event.target.value) })} />
                    <button type="button" className="icon-button" onClick={() => setItems(items.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>
            <Button className="button-large" loading={working} onClick={() => void confirm()}>Add {items.length} items to bill</Button>
          </div>
        )}
      </section>
    </main>
  );
}

export default function OcrPage() { return <Protected><OcrContent /></Protected>; }
