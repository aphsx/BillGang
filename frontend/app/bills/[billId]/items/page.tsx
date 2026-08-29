"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Minus, Plus, Receipt, ScanLine, Trash2 } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api, money } from "@/lib/api";
import type { BillDetails, BillItem } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage, Input } from "@/components/ui";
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
  return <main className="page items-page"><BillNav bill={details.bill} title="Add Items" action={<Link className="screen-action-link" href={`/bills/${billId}/assign`}>Done</Link>} /><section className="items-list-panel"><div className="items-toolbar"><Link className="button button-ghost" href={`/bills/${billId}/ocr`}><ScanLine size={17} /> Scan Receipt</Link></div>{error && <ErrorMessage>{error}</ErrorMessage>}<div className="item-list">{details.items.length === 0 ? <div className="empty-state"><ReceiptIcon /><h3>No items yet</h3><p>Add items below or scan a receipt.</p><Link className="button button-ghost" href={`/bills/${billId}/ocr`}><ScanLine size={17} /> Scan Receipt</Link></div> : details.items.map((item) => <div className="item-row" key={item.id}><div><strong>{item.name}</strong><div className="muted">x{item.quantity} · {money(item.unit_price)}</div></div><div className="item-price">{money(item.quantity * item.unit_price)}</div><div className="item-controls"><button className="icon-button" onClick={() => void api.updateItem(billId, item.id, { quantity: Math.max(1, item.quantity - 1) }).then(load)}><Minus size={15} /></button><span>{item.quantity}</span><button className="icon-button" onClick={() => void api.updateItem(billId, item.id, { quantity: item.quantity + 1 }).then(load)}><Plus size={15} /></button><button className="icon-button" onClick={() => void remove(item)}><Trash2 size={15} /></button></div></div>)}</div></section><section className="add-panel"><h3>Add Item</h3><form onSubmit={addItem}><Input id="item" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Item name" /><div className="add-item-row"><div className="quantity-control"><button type="button" className="stepper-button" onClick={() => setForm({ ...form, quantity: String(Math.max(1, Number(form.quantity) - 1)) })}><Minus size={17} /></button><Input id="quantity" type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /><button type="button" className="stepper-button" onClick={() => setForm({ ...form, quantity: String(Number(form.quantity) + 1) })}><Plus size={17} /></button></div><Input id="price" type="number" min="0" step=".01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Price" /></div><Button className="button-large" loading={saving}><Plus size={17} /> Add Item</Button></form></section></main>;
}
function ReceiptIcon() { return <div className="empty-icon"><Receipt size={26} /></div>; }
export default function ItemsPage() { return <Protected><ItemsPageContent /></Protected>; }
