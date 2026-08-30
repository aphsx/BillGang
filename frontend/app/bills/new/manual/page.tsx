"use client";

import Link from "next/link";
import { CalendarDays, ChevronLeft, Receipt } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

function ManualBillForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    date: new Date().toISOString().slice(0, 10),
    service: "0",
    vat: "7",
    serviceEnabled: false,
    vatEnabled: false,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(key: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api.createBill({
        name: form.name.trim(),
        date: form.date,
        service_charge_pct: form.serviceEnabled ? Number(form.service) : 0,
        vat_pct: form.vatEnabled ? Number(form.vat) : 0,
      });
      router.push(`/bills/${result.bill.id}/items`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create bill");
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title="Create manually" />
      <div className="mb-5">
        <Link className="inline-flex items-center gap-1 text-sm font-bold text-blue" href="/bills/new">
          <ChevronLeft size={17} /> Back to options
        </Link>
      </div>
      <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-soft text-blue">
            <Receipt size={25} />
          </span>
          <div>
            <h2>Bill details</h2>
            <p className="text-sm text-muted">You can add items on the next step.</p>
          </div>
        </div>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <form className="grid gap-4" onSubmit={submit}>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="manual-bill-name">
              Bill name
            </label>
            <Input
              id="manual-bill-name"
              data-testid="bill-name"
              required
              value={form.name}
              onChange={update("name")}
              placeholder="Dinner at Joe's"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="manual-bill-date">
              Date
            </label>
            <div className="relative">
              <CalendarDays className="absolute left-3 top-3 z-10 text-muted" size={18} />
              <Input
                className="pl-10"
                id="manual-bill-date"
                type="date"
                required
                value={form.date}
                onChange={update("date")}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 items-start gap-3">
            <div className="grid items-start gap-1.5">
              <label className="flex min-h-6 items-center gap-2 text-xs font-bold text-muted">
                <input
                  type="checkbox"
                  checked={form.serviceEnabled}
                  onChange={(event) => setForm((current) => ({ ...current, serviceEnabled: event.target.checked }))}
                />
                Service
              </label>
              {form.serviceEnabled && (
                <Input
                  id="manual-service"
                  data-testid="bill-service"
                  type="number"
                  min="0"
                  step=".01"
                  value={form.service}
                  onChange={update("service")}
                  aria-label="Service charge percentage"
                />
              )}
            </div>
            <div className="grid items-start gap-1.5">
              <label className="flex min-h-6 items-center gap-2 text-xs font-bold text-muted">
                <input
                  type="checkbox"
                  checked={form.vatEnabled}
                  onChange={(event) => setForm((current) => ({ ...current, vatEnabled: event.target.checked }))}
                />
                VAT
              </label>
              {form.vatEnabled && (
                <Input
                  id="manual-vat"
                  data-testid="bill-vat"
                  type="number"
                  min="0"
                  step=".01"
                  value={form.vat}
                  onChange={update("vat")}
                  aria-label="VAT percentage"
                />
              )}
            </div>
          </div>
          <Button type="submit" className="mt-2 min-h-14 w-full" data-testid="create-bill" loading={saving}>
            Create Bill
          </Button>
        </form>
      </section>
    </main>
  );
}

export default function ManualBillPage() {
  return (
    <Protected>
      <ManualBillForm />
    </Protected>
  );
}
