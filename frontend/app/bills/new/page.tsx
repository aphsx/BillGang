"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input } from "@/components/ui";

function NewBillForm() {
  const [form, setForm] = useState({ name: "", date: new Date().toISOString().slice(0, 10), service: "0", vat: "7" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setSaving(true);
    try {
      const result = await api.createBill({ name: form.name, date: form.date, service_charge_pct: Number(form.service), vat_pct: Number(form.vat) });
      window.location.href = `/bills/${result.bill.id}/items`;
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create bill"); setSaving(false); }
  }
  return <main className="page"><Link className="muted" href="/"><ArrowLeft size={16} /> Back to bills</Link><section className="card form-card"><div className="eyebrow">New shared expense</div><h1>Create a bill</h1><p className="muted">Add the basics first. You can invite everyone and add items next.</p><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}<div className="field"><label htmlFor="name">Bill name</label><Input id="name" required value={form.name} onChange={update("name")} placeholder="Dinner at Somtum House" /></div><div className="field"><label htmlFor="date">Date</label><Input id="date" type="date" required value={form.date} onChange={update("date")} /></div><div className="input-row"><div className="field"><label htmlFor="service">Service charge (%)</label><Input id="service" type="number" min="0" step=".01" value={form.service} onChange={update("service")} /></div><div className="field"><label htmlFor="vat">VAT (%)</label><Input id="vat" type="number" min="0" step=".01" value={form.vat} onChange={update("vat")} /></div></div><Button type="submit" className="button-large" loading={saving}>Continue to items</Button></form></section></main>;
}
export default function NewBillPage() { return <Protected><NewBillForm /></Protected>; }
