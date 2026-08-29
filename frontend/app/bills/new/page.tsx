"use client";

import { useState } from "react";
import { CalendarDays, Plus, Receipt } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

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
  return <main className="page"><ScreenAppBar title="Create Bill" /><section className="screen-intro"><div className="hero-illustration hero-illustration-small"><Receipt size={56} /><span><Plus size={20} /></span></div><h1>New Bill</h1><p className="muted">Enter bill details to get started.</p></section><section className="card create-card"><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}<div className="field"><label htmlFor="name">Bill Name</label><Input id="name" required value={form.name} onChange={update("name")} placeholder="Dinner at Joe's" /></div><div className="field"><label htmlFor="date">Date</label><div className="input-with-icon"><CalendarDays size={18} /><Input id="date" type="date" required value={form.date} onChange={update("date")} /></div></div><div className="input-row"><div className="field"><label htmlFor="service">Service (%)</label><Input id="service" type="number" min="0" step=".01" value={form.service} onChange={update("service")} /></div><div className="field"><label htmlFor="vat">VAT (%)</label><Input id="vat" type="number" min="0" step=".01" value={form.vat} onChange={update("vat")} /></div></div><Button type="submit" className="button-large" loading={saving}>Create Bill</Button></form></section></main>;
}
export default function NewBillPage() { return <Protected><NewBillForm /></Protected>; }
