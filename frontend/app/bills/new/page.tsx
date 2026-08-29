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
  return <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8"><ScreenAppBar title="Create Bill" /><section className="pt-4 text-center"><div className="relative mx-auto grid h-32 w-32 place-items-center rounded-full bg-soft text-blue"><Receipt size={56} /><span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white shadow-md"><Plus size={20} /></span></div><h1 className="my-6 mb-2 text-3xl font-bold leading-tight">New Bill</h1><p className="mb-7 text-base text-muted">Enter bill details to get started.</p></section><section className="mt-0 rounded-2xl border border-line bg-white p-5 shadow-sm"><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}<div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="name">Bill Name</label><Input id="name" data-testid="bill-name" required value={form.name} onChange={update("name")} placeholder="Dinner at Joe's" /></div><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="date">Date</label><div className="relative"><CalendarDays className="absolute left-3 top-3 z-10 text-muted" size={18} /><Input className="pl-10" id="date" type="date" required value={form.date} onChange={update("date")} /></div></div><div className="grid grid-cols-2 gap-3"><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="service">Service (%)</label><Input id="service" data-testid="bill-service" type="number" min="0" step=".01" value={form.service} onChange={update("service")} /></div><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="vat">VAT (%)</label><Input id="vat" data-testid="bill-vat" type="number" min="0" step=".01" value={form.vat} onChange={update("vat")} /></div></div><Button type="submit" className="min-h-14 w-full" data-testid="create-bill" loading={saving}>Create Bill</Button></form></section></main>;
}
export default function NewBillPage() { return <Protected><NewBillForm /></Protected>; }
