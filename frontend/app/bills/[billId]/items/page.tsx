"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Minus, Plus, Receipt, ScanLine, Trash2 } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api, money } from "@/lib/api";
import type { BillDetails, BillItem } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage, Input } from "@/components/ui";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";

const OCR_LOADING_STEPS = [
  "Uploading receipt image",
  "Reading Thai text",
  "Organizing items and prices",
];
const OCR_MAX_WAIT_MS = 90_000;
const OCR_DRAFT_KEY = (billId: string) => `billgang:ocr-draft:${billId}`;

type OcrDraft = {
  bill: {
    name: string;
    date: string;
    receipt_total?: number;
    charges_included: boolean;
    vat_pct: number;
    service_charge_pct: number;
  };
  items: { name: string; quantity: number; unit_price: number }[];
};

function ItemsPageContent() {
  const { billId } = useParams<{ billId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const ocrState = searchParams.get("ocr");
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [form, setForm] = useState({ name: "", quantity: "1", price: "" });
  const [draftItems, setDraftItems] = useState<BillItem[]>([]);
  const [draftBill, setDraftBill] = useState<OcrDraft["bill"] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(ocrState === "processing");
  const [ocrStep, setOcrStep] = useState(0);
  const load = useCallback(async () => {
    try {
      const nextDetails = await api.bill(billId);
      setDetails(nextDetails);
      const hasItems = nextDetails.items.length > 0;
      if (hasItems) setOcrLoading(false);
      return hasItems;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this bill");
      return false;
    }
  }, [billId]);
  useEffect(() => {
    setOcrLoading(ocrState === "processing");
    if (ocrState === "failed") {
      setError("Could not read the receipt. You can add items manually.");
    }
    if (ocrState !== "processing") {
      void load();
      return;
    }

    const startedAt = Date.now();
    let pollInFlight = false;
    const stopPolling = (interval: number) => window.clearInterval(interval);
    const poll = () => {
      if (pollInFlight) return;
      if (Date.now() - startedAt >= OCR_MAX_WAIT_MS) {
        stopPolling(interval);
        setOcrLoading(false);
        setError("Receipt reading timed out. You can retry the scan.");
        router.replace(`/bills/${billId}/items?ocr=failed`);
        return;
      }
      pollInFlight = true;
      void load()
        .then((hasItems) => {
          if (hasItems) stopPolling(interval);
        })
        .finally(() => {
          pollInFlight = false;
        });
    };

    const interval = window.setInterval(poll, 1200);
    poll();
    return () => stopPolling(interval);
  }, [billId, load, ocrState, router]);
  useEffect(() => {
    if (ocrState !== "review") return;
    const rawDraft = window.sessionStorage.getItem(OCR_DRAFT_KEY(billId));
    if (!rawDraft) {
      setError("OCR draft was not found. You can add items manually.");
      return;
    }
    try {
      const draft = JSON.parse(rawDraft) as OcrDraft;
      setDraftBill(draft.bill);
      setDraftItems(
        draft.items.map((item, index) => ({
          ...item,
          id: `pending-ocr-${index}`,
          bill_id: billId,
        })),
      );
    } catch {
      setError("OCR draft could not be loaded. You can add items manually.");
    }
  }, [billId, ocrState]);
  useEffect(() => {
    if (ocrState !== "processing" || !ocrLoading) return;
    setOcrStep(0);
    const timers = OCR_LOADING_STEPS.slice(1).map((_, index) =>
      window.setTimeout(() => setOcrStep(index + 1), (index + 1) * 2200),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [ocrLoading, ocrState]);
  function addItem(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.price) {
      setError("Enter an item name and price");
      return;
    }
    const optimistic: BillItem = { id: `pending-${Date.now()}`, bill_id: billId, name: form.name, quantity: Number(form.quantity), unit_price: Number(form.price) };
    setDraftItems((current) => [...current, optimistic]);
    setForm({ name: "", quantity: "1", price: "" });
  }
  async function finishItems() {
    if (draftItems.length === 0 && ocrState !== "review") {
      router.push(`/bills/${billId}/assign`);
      return;
    }
    setSaving(true); setError("");
    try {
      if (ocrState === "review") {
        if (!draftBill) throw new Error("OCR draft is still loading. Please try again.");
        await api.finalizeBill(billId, {
          ...draftBill,
          items: draftItems.map(({ name, quantity, unit_price }) => ({ name, quantity, unit_price })),
        });
        window.sessionStorage.removeItem(OCR_DRAFT_KEY(billId));
      } else {
        await api.addItem(billId, {
          items: draftItems.map(({ name, quantity, unit_price }) => ({ name, quantity, unit_price })),
        });
      }
      router.push(`/bills/${billId}/assign`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save items");
      setSaving(false);
    }
  }
  async function remove(item: BillItem) {
    setDetails((current) => current && { ...current, items: current.items.filter((row) => row.id !== item.id) });
    if (item.id.startsWith("pending-")) {
      setDraftItems((current) => current.filter((row) => row.id !== item.id));
      return;
    }
    try { await api.deleteItem(billId, item.id); } catch (err) { await load(); setError(err instanceof Error ? err.message : "Could not remove item"); }
  }
  function changeQuantity(item: BillItem, quantity: number) {
    setDetails((current) => current && { ...current, items: current.items.map((row) => row.id === item.id ? { ...row, quantity } : row) });
    if (item.id.startsWith("pending-")) {
      setDraftItems((current) => current.map((row) => row.id === item.id ? { ...row, quantity } : row));
      return;
    }
    void api.updateItem(billId, item.id, { quantity }).then(load).catch((err) => setError(err instanceof Error ? err.message : "Could not update item"));
  }
  if (!details) return <div className="grid min-h-screen place-items-center"><span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" /></div>;
  const displayedItems = [...details.items, ...draftItems];
  const reviewingOcr = ocrState === "review";
  const waitingForOcr = ocrState === "processing" && ocrLoading;

  return <main className={`mx-auto min-h-screen w-full max-w-md bg-bg px-5 ${waitingForOcr ? "pb-8" : "pb-80"}`}>
    <BillNav
      bill={details.bill}
      title={t("items.title")}
      action={!waitingForOcr && (!reviewingOcr || draftBill) && <button type="button" className="border-0 bg-transparent font-bold text-blue disabled:opacity-50" onClick={() => void finishItems()} disabled={saving}>{saving ? t("common.saving") : t("common.done")}</button>}
    />
    <section className="px-0 py-4">
      {!waitingForOcr && <div className="mb-4 flex justify-start">
        <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-blue bg-transparent px-4 font-bold text-blue" href={`/bills/${billId}/ocr`}><ScanLine size={17} /> {ocrState === "failed" ? t("newBill.scanReceipt") : t("newBill.scanReceipt")}</Link>
      </div>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {waitingForOcr ? <div className="grid gap-3 opacity-30" aria-hidden="true">
        <div className="h-24 rounded-2xl border border-line bg-white" />
        <div className="h-24 rounded-2xl border border-line bg-white" />
      </div> : (
        <div className="grid gap-3">
          {displayedItems.length === 0 ? <div className="p-12 px-5 text-center"><ReceiptIcon /><h3>{t("items.noItemsYet")}</h3><p className="mb-6 text-muted">{t("newBill.subtitle")}</p><Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-blue px-4 font-bold text-blue" href={`/bills/${billId}/ocr`}><ScanLine size={17} /> {t("newBill.scanReceipt")}</Link></div> : displayedItems.map((item) => <div className="grid min-w-0 grid-cols-2 items-center gap-3 rounded-2xl border border-line bg-white p-4" key={item.id}><div className="min-w-0 break-words"><strong>{item.name}</strong><div className="text-muted">x{item.quantity} · {money(item.unit_price)}</div></div><div className="text-right font-bold">{money(item.quantity * item.unit_price)}</div><div className="col-span-2 flex items-center justify-end gap-1.5"><button type="button" className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-muted" onClick={() => changeQuantity(item, Math.max(1, item.quantity - 1))}><Minus size={15} /></button><span>{item.quantity}</span><button type="button" className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-muted" onClick={() => changeQuantity(item, item.quantity + 1)}><Plus size={15} /></button><button type="button" className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-muted" onClick={() => void remove(item)}><Trash2 size={15} /></button></div></div>)}
        </div>
      )}
    </section>
    {!waitingForOcr && <section className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-md rounded-t-2xl bg-white px-5 pb-6 pt-4 shadow-md">
      <h3 className="mb-3">{t("items.addItem")}</h3>
      <form onSubmit={addItem} className="grid gap-3">
        <Input id="item" data-testid="item-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("items.itemNamePlaceholder")} />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 items-center rounded-lg border border-line bg-input">
            <button type="button" className="m-1 grid h-9 w-9 flex-none place-items-center rounded-lg border-0 bg-soft text-blue" onClick={() => setForm({ ...form, quantity: String(Math.max(1, Number(form.quantity) - 1)) })}><Minus size={17} /></button>
            <Input className="min-w-0 border-0 bg-transparent text-center shadow-none" id="quantity" data-testid="item-quantity" type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            <button type="button" className="m-1 grid h-9 w-9 flex-none place-items-center rounded-lg border-0 bg-soft text-blue" onClick={() => setForm({ ...form, quantity: String(Number(form.quantity) + 1) })}><Plus size={17} /></button>
          </div>
          <Input id="price" data-testid="item-price" type="number" min="0" step=".01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder={t("items.price")} />
        </div>
        <Button type="submit" className="min-h-14 w-full" data-testid="add-item" loading={saving}><Plus size={17} /> {t("items.addItem")}</Button>
      </form>
    </section>}
    {waitingForOcr && <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 px-5" role="alertdialog" aria-modal="true" aria-labelledby="ocr-loading-title">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
        <span className="mx-auto mb-5 grid h-16 w-16 animate-pulse place-items-center rounded-full bg-soft text-blue"><ScanLine size={30} /></span>
        <h2 id="ocr-loading-title">Reading receipt...</h2>
        <p className="mt-2 text-sm text-muted">Items will appear here automatically.</p>
        <div className="mt-6 grid gap-2 text-left">
          {OCR_LOADING_STEPS.map((step, index) => (
            <div className={`rounded-xl px-3 py-2 text-sm transition-colors ${index === ocrStep ? "bg-indigo-50 font-bold text-blue" : "text-muted"}`} key={step}>
              <span className="mr-2 inline-block w-4 text-center">{index === ocrStep ? "•" : "○"}</span>{step}
            </div>
          ))}
        </div>
      </div>
    </div>}
  </main>;
}
function ReceiptIcon() { return <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-blue"><Receipt size={26} /></div>; }
export default function ItemsPage() { return <Protected><ItemsPageContent /></Protected>; }
