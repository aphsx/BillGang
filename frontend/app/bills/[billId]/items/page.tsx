"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Minus, Plus, ScanLine, Trash2 } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api, money } from "@/lib/api";
import type { BillDetails, BillItem } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Button, Card, ErrorMessage, Input } from "@/components/ui";
import { useParams } from "next/navigation";

function ItemsPageContent() {
  const { billId } = useParams<{ billId: string }>();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [form, setForm] = useState({ name: "", quantity: "1", price: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const load = async () => { try { setDetails(await api.bill(billId)); } catch (err) { setError(err instanceof Error ? err.message : "Could not load this bill"); } };
  useEffect(() => { void load(); }, [billId]);
  async function addItem(event: React.FormEvent) {
    event.preventDefault(); if (!form.name || !form.price) return;
    setSaving(true); setError("");
    const optimistic: BillItem = { id: `pending-${Date.now()}`, bill_id: billId, name: form.name, quantity: Number(form.quantity), unit_price: Number(form.price) };
    setDetails((current) => current && { ...current, items: [...current.items, optimistic] });
    setForm({ name: "", quantity: "1", price: "" });
    try { await api.addItem(billId, { name: optimistic.name, quantity: optimistic.quantity, unit_price: optimistic.unit_price }); await load(); }
    catch (err) { setDetails((current) => current && { ...current, items: current.items.filter((item) => item.id !== optimistic.id) }); setError(err instanceof Error ? err.message : "Could not add item"); }
    finally { setSaving(false); }
  }
  async function remove(item: BillItem) {
    setDetails((current) => current && { ...current, items: current.items.filter((row) => row.id !== item.id) });
    try { await api.deleteItem(billId, item.id); } catch (err) { await load(); setError(err instanceof Error ? err.message : "Could not remove item"); }
  }
  if (!details) return <div className="screen-center"><span className="spinner" /></div>;
  const subtotal = details.items.reduce((total, item) => total + item.quantity * item.unit_price, 0);
  return <main className="page"><BillNav bill={details.bill} /><div className="wide-layout"><Card><div className="section-head"><div><h2>Items</h2><p className="muted">Add everything on the receipt before assigning.</p></div><Link className="button button-ghost" href={`/bills/${billId}/ocr`}><ScanLine size={16} /> Scan receipt</Link></div>{error && <ErrorMessage>{error}</ErrorMessage>}<form onSubmit={addItem} className="input-row" style={{ gridTemplateColumns: "1fr 80px 110px auto", alignItems: "end" }}><div className="field"><label htmlFor="item">Item name</label><Input id="item" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pad Thai" /></div><div className="field"><label htmlFor="quantity">Qty</label><Input id="quantity" type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></div><div className="field"><label htmlFor="price">Unit price</label><Input id="price" type="number" min="0" step=".01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="0.00" /></div><Button loading={saving}><Plus size={17} /> Add</Button></form><div className="item-list">{details.items.length === 0 ? <div className="notice">No items yet. Add one manually or use receipt OCR.</div> : details.items.map((item) => <div className="item-row" key={item.id}><div><strong>{item.name}</strong><div className="muted">{item.quantity} × {money(item.unit_price)}</div></div><div className="item-price">{money(item.quantity * item.unit_price)}</div><div className="item-controls"><button className="icon-button" onClick={() => void api.updateItem(billId, item.id, { quantity: Math.max(1, item.quantity - 1) }).then(load)}><Minus size={15} /></button><span>{item.quantity}</span><button className="icon-button" onClick={() => void api.updateItem(billId, item.id, { quantity: item.quantity + 1 }).then(load)}><Plus size={15} /></button><button className="icon-button" onClick={() => void remove(item)}><Trash2 size={15} /></button></div></div>)}</div></Card><Card><div className="eyebrow">Running total</div><div className="summary-total">{money(subtotal)}</div><p className="muted">Before {details.bill.vat_pct}% VAT and {details.bill.service_charge_pct}% service charge.</p><Link className="button button-primary button-large" href={`/bills/${billId}/assign`}>Assign items</Link></Card></div></main>;
}
export default function ItemsPage() { return <Protected><ItemsPageContent /></Protected>; }
