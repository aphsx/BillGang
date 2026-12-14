"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Minus, Pencil, Plus, ScanLine, Trash2, X } from "lucide-react";
import { api, money } from "@/lib/api";
import { openBillAsMember } from "@/lib/bill-access";
import { persistDraftItems } from "@/lib/bill-persist";
import type { BillDetails, BillItem } from "@/lib/types";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { MascotLoading } from "@/components/mascot-loading";
import { HeaderActions } from "@/components/app-frame";
import { AddItemBar, ScanReceiptButton } from "@/components/static-chrome";
import { OcrLoading } from "@/components/ocr-loading";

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
  const { t, locale } = useI18n();
  const ocrState = searchParams.get("ocr");
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [form, setForm] = useState({ name: "", quantity: "1", price: "" });
  const [draftItems, setDraftItems] = useState<BillItem[]>([]);
  const [draftBill, setDraftBill] = useState<OcrDraft["bill"] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(ocrState === "processing");
  const [editingItem, setEditingItem] = useState<BillItem | null>(null);
  const [editForm, setEditForm] = useState({ name: "", quantity: "1", price: "" });

  const load = useCallback(async () => {
    try {
      const nextDetails = await openBillAsMember(billId);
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

  function addItem(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.price) {
      setError("Enter an item name and price");
      return;
    }
    setError("");
    const optimistic: BillItem = {
      id: `pending-${Date.now()}`,
      bill_id: billId,
      name: form.name,
      quantity: Number(form.quantity),
      unit_price: Number(form.price),
    };
    setDraftItems((current) => [...current, optimistic]);
    setForm({ name: "", quantity: "1", price: "" });
  }

  async function finishItems() {
    if (draftItems.length === 0 && ocrState !== "review") {
      router.push(`/bills/${billId}/assign`);
      return;
    }

    setError("");

    // OCR finalize must finish before assign (needs server item ids).
    if (ocrState === "review") {
      setSaving(true);
      try {
        if (!draftBill) throw new Error("OCR draft is still loading. Please try again.");
        await api.finalizeBill(billId, {
          ...draftBill,
          items: draftItems.map(({ name, quantity, unit_price }) => ({
            name,
            quantity,
            unit_price,
          })),
        });
        window.sessionStorage.removeItem(OCR_DRAFT_KEY(billId));
        router.push(`/bills/${billId}/assign`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not save items");
        setSaving(false);
      }
      return;
    }

    // Manual draft items: navigate now, save in the background.
    const itemsToSave = draftItems.map(({ name, quantity, unit_price }) => ({
      name,
      quantity,
      unit_price,
    }));
    setSaving(true);
    void persistDraftItems(billId, itemsToSave);
    router.push(`/bills/${billId}/assign`);
  }

  async function remove(item: BillItem) {
    setDetails(
      (current) =>
        current && {
          ...current,
          items: current.items.filter((row) => row.id !== item.id),
        },
    );
    if (item.id.startsWith("pending-")) {
      setDraftItems((current) => current.filter((row) => row.id !== item.id));
      return;
    }
    try {
      await api.deleteItem(billId, item.id);
    } catch (err) {
      await load();
      setError(err instanceof Error ? err.message : "Could not remove item");
    }
  }

  function changeQuantity(item: BillItem, quantity: number) {
    setDetails(
      (current) =>
        current && {
          ...current,
          items: current.items.map((row) =>
            row.id === item.id ? { ...row, quantity } : row,
          ),
        },
    );
    if (item.id.startsWith("pending-")) {
      setDraftItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, quantity } : row)),
      );
      return;
    }
    void api
      .updateItem(billId, item.id, { quantity })
      .then(load)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not update item"),
      );
  }

  function openEdit(item: BillItem) {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      quantity: String(item.quantity),
      price: String(item.unit_price),
    });
    setError("");
  }

  function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingItem) return;
    const trimmedName = editForm.name.trim();
    const nextQty = Math.max(1, Math.round(Number(editForm.quantity) || 1));
    const nextPrice = Number(editForm.price);
    if (!trimmedName || !Number.isFinite(nextPrice)) {
      setError(locale === "th" ? "กรอกชื่อรายการและราคาให้ถูกต้อง" : "Enter a valid item name and price");
      return;
    }

    const target = editingItem;
    const patch = { name: trimmedName, quantity: nextQty, unit_price: nextPrice };
    setEditingItem(null);
    setError("");

    setDetails(
      (current) =>
        current && {
          ...current,
          items: current.items.map((row) => (row.id === target.id ? { ...row, ...patch } : row)),
        },
    );
    if (target.id.startsWith("pending-")) {
      setDraftItems((current) =>
        current.map((row) => (row.id === target.id ? { ...row, ...patch } : row)),
      );
      return;
    }
    void api
      .updateItem(billId, target.id, patch)
      .then(load)
      .catch((err) => {
        void load();
        setError(err instanceof Error ? err.message : "Could not update item");
      });
  }

  const displayedItems = [...(details?.items ?? []), ...draftItems];
  const subtotal = displayedItems.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const reviewingOcr = ocrState === "review";
  const waitingForOcr = ocrState === "processing" && ocrLoading;
  const canFinish = Boolean(details) && !waitingForOcr && (!reviewingOcr || Boolean(draftBill));

  if (waitingForOcr) return <OcrLoading />;

  return (
    <>
      <HeaderActions>
        <button
          type="button"
          className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={saving || !canFinish}
          onClick={() => void finishItems()}
        >
          {saving ? t("common.saving") : t("common.done")}
        </button>
      </HeaderActions>

      <main className="mx-auto w-full max-w-md px-4 pb-60 pt-4">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="m-0 truncate text-lg font-bold text-slate-900">
              {details?.bill.name || "\u00a0"}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {displayedItems.length} {t("summary.items")} · {money(subtotal)}
            </p>
          </div>
          <ScanReceiptButton billId={billId} />
        </div>

        {reviewingOcr && (
          <div className="mb-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-800">
            {locale === "th"
              ? "ตรวจสอบรายการที่สแกนด้านล่าง แก้ไขจำนวนหรือลบรายการได้ แล้วกดถัดไป"
              : "Review the scanned items below, adjust quantities if needed, then continue."}
          </div>
        )}

        {error && (
          <div
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}

        {!details ? (
          <MascotLoading fullScreen={false} />
        ) : displayedItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center shadow-2xs">
            <p className="m-0 text-sm font-medium text-slate-700">{t("items.noItemsYet")}</p>
            <p className="mt-1 text-xs text-slate-500">
              {locale === "th"
                ? "เพิ่มรายการด้านล่าง หรือสแกนใบเสร็จเพื่อดึงรายการอัตโนมัติ"
                : "Add items below or scan a receipt to import them automatically."}
            </p>
            <Link
              href={`/bills/${billId}/ocr`}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-slate-50"
            >
              <ScanLine size={16} className="text-blue-600" />
              <span>{t("newBill.scanReceipt")}</span>
            </Link>
          </div>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {displayedItems.map((item) => (
              <li key={item.id}>
                <article className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">
                        {item.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {money(item.unit_price)} ·{" "}
                        <span className="font-semibold text-slate-900">
                          {money(item.quantity * item.unit_price)}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100"
                        onClick={() =>
                          changeQuantity(item, Math.max(1, item.quantity - 1))
                        }
                        aria-label="decrease"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="min-w-6 text-center text-sm font-semibold tabular-nums text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100"
                        onClick={() => changeQuantity(item, item.quantity + 1)}
                        aria-label="increase"
                      >
                        <Plus size={14} />
                      </button>
                      <button
                        type="button"
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                        onClick={() => openEdit(item)}
                        aria-label={t("common.edit")}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        onClick={() => void remove(item)}
                        aria-label={t("items.deleteItem")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </main>

      <AddItemBar
        name={form.name}
        quantity={form.quantity}
        price={form.price}
        saving={saving}
        canContinue={canFinish}
        onName={(name) => setForm((current) => ({ ...current, name }))}
        onQuantity={(quantity) => setForm((current) => ({ ...current, quantity }))}
        onPrice={(price) => setForm((current) => ({ ...current, price }))}
        onSubmit={addItem}
        onContinue={() => void finishItems()}
      />

      {editingItem && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-slate-900/40 px-4 pb-5 backdrop-blur-[1px] sm:place-items-center"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingItem(null);
          }}
        >
          <form
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onSubmit={saveEdit}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="m-0 text-base font-bold text-slate-900">
                {locale === "th" ? "แก้ไขรายการ" : "Edit item"}
              </h2>
              <button
                type="button"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={t("common.close")}
                onClick={() => setEditingItem(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-3">
              <div>
                <label
                  htmlFor="edit-item-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {t("items.itemNamePlaceholder")}
                </label>
                <input
                  id="edit-item-name"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                  autoFocus
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm((current) => ({ ...current, name: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="edit-item-qty"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    {locale === "th" ? "จำนวน" : "Quantity"}
                  </label>
                  <input
                    id="edit-item-qty"
                    type="number"
                    min="1"
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                    value={editForm.quantity}
                    onChange={(e) =>
                      setEditForm((current) => ({ ...current, quantity: e.target.value }))
                    }
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-item-price"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    {t("items.price")}
                  </label>
                  <input
                    id="edit-item-price"
                    type="number"
                    step=".01"
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                    value={editForm.price}
                    onChange={(e) =>
                      setEditForm((current) => ({ ...current, price: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setEditingItem(null)}
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {t("common.save")}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function ItemsPage() {
  return (
    <Suspense fallback={<MascotLoading fullScreen={false} />}>
      <ItemsPageContent />
    </Suspense>
  );
}
