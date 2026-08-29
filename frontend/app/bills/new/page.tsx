"use client";

import { useRef, useState } from "react";
import { Camera, CalendarDays, Images, Plus, Receipt } from "lucide-react";
import { useRouter } from "next/navigation";
import { Webcam, type WebcamHandle } from "react-webcam-kit";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

function NewBillForm() {
  const router = useRouter();
  const webcamRef = useRef<WebcamHandle>(null);
  const [form, setForm] = useState({ name: "", date: new Date().toISOString().slice(0, 10), service: "0", vat: "7" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [scanProcessing, setScanProcessing] = useState(false);
  const [scanBillId, setScanBillId] = useState<string | null>(null);
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setSaving(true);
    try {
      const result = await api.createBill({ name: form.name, date: form.date, service_charge_pct: Number(form.service), vat_pct: Number(form.vat) });
      router.push(`/bills/${result.bill.id}/items`);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create bill"); setSaving(false); }
    finally { setSaving(false); }
  }

  async function captureReceipt() {
    const blob = await webcamRef.current?.getScreenshotBlob({ format: "image/jpeg", quality: 0.9, width: 1600 });
    if (!blob) {
      setCameraError("Could not capture an image. Please try again or choose a file.");
      return;
    }
    const file = new File([blob], "receipt.jpg", { type: "image/jpeg" });
    webcamRef.current?.stop();
    setCameraOpen(false);
    setCameraError("");
    void scanAndCreate(file);
  }

  async function scanAndCreate(file: File) {
    setScanProcessing(true); setSaving(true); setError("");
    try {
      const result = await api.createBill({
        name: "Scanned receipt",
        date: new Date().toISOString().slice(0, 10),
        service_charge_pct: 0,
        vat_pct: 0,
      });
      setScanBillId(result.bill.id);
      const ocrResult = await api.ocr(result.bill.id, file);
      await api.updateBill(result.bill.id, {
        name: ocrResult.store_name?.trim() || "Scanned receipt",
        date: ocrResult.date || new Date().toISOString().slice(0, 10),
        vat_pct: ocrResult.vat_pct ?? 0,
        service_charge_pct: ocrResult.service_charge_pct ?? 0,
      });
      if (ocrResult.items.length === 0) throw new Error("No items were detected. You can add them manually.");
      await api.addItem(result.bill.id, { items: ocrResult.items });
      router.push(`/bills/${result.bill.id}/items`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not scan receipt");
    } finally {
      setSaving(false);
      setScanProcessing(false);
    }
  }

  function openCamera() {
    setError("");
    setCameraError("");
    setScanBillId(null);
    setCameraOpen(true);
  }

  if (cameraOpen) return <main className="fixed inset-0 z-50 bg-black" role="dialog" aria-label="Scan receipt">
    <Webcam
      ref={webcamRef}
      audio={false}
      startOnMount
      videoConstraints={{ width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: { ideal: "environment" } }}
      onError={(camera) => setCameraError("message" in camera ? camera.message : "Could not access the camera.")}
      fallback={<div className="grid h-full place-items-center p-6 text-center text-sm text-white">Camera is not available in this browser.</div>}
      className="h-full w-full object-cover"
    />
    <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent p-5">
      <span className="font-bold text-white">Scan Receipt</span>
      <button type="button" className="rounded-full border border-white/70 px-4 py-2 text-sm font-bold text-white" onClick={() => { webcamRef.current?.stop(); setCameraOpen(false); setCameraError(""); }}>Close</button>
    </div>
    {cameraError && <div className="absolute inset-x-5 bottom-36 rounded-xl bg-red-600/90 px-4 py-3 text-center text-sm text-white">{cameraError}</div>}
    <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-10 bg-gradient-to-t from-black/80 to-transparent px-6 pb-10 pt-20">
      <label className="grid h-14 w-14 cursor-pointer place-items-center rounded-full border-2 border-white text-white" aria-label="Choose photo from album">
        <input className="sr-only" type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; webcamRef.current?.stop(); setCameraOpen(false); setCameraError(""); void scanAndCreate(file); }} />
        <Images size={22} />
      </label>
      <button type="button" className="grid h-20 w-20 place-items-center rounded-full border-4 border-white bg-white/25 text-white shadow-lg" onClick={() => void captureReceipt()} aria-label="Take photo"><Camera size={32} /></button>
    </div>
  </main>;

  if (scanProcessing) return <main className="fixed inset-0 z-50 grid place-items-center bg-black px-8 text-center text-white">
    <div>
      <span className="mx-auto mb-5 grid h-16 w-16 animate-pulse place-items-center rounded-full bg-white/15"><Camera size={30} /></span>
      <h1 className="text-2xl font-bold">Reading receipt...</h1>
      <p className="mt-3 text-sm text-white/70">Detecting store name, date, VAT, service charge, and items automatically.</p>
    </div>
  </main>;

  return <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
    <ScreenAppBar title="Create Bill" />
    <section className="pt-4 text-center">
      <div className="relative mx-auto grid h-32 w-32 place-items-center rounded-full bg-soft text-blue">
        <Receipt size={56} />
        <span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white shadow-md"><Plus size={20} /></span>
      </div>
      <h1 className="my-6 mb-2 text-3xl font-bold leading-tight">New Bill</h1>
      <p className="mb-7 text-base text-muted">Choose how you would like to start.</p>
    </section>
    <section className="mt-0 rounded-2xl border border-line bg-white p-5 shadow-sm">
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="mb-5 flex items-center gap-3 rounded-2xl border border-dashed border-blue/35 bg-indigo-50 p-4 text-left">
        <span className="grid h-11 w-11 flex-none place-items-center rounded-xl bg-soft text-blue"><Camera size={21} /></span>
        <span className="min-w-0 flex-1"><strong className="block">Scan a receipt</strong><span className="mt-1 block text-xs text-muted">Take a photo or choose one from your album.</span></span>
        <Button type="button" variant="ghost" className="min-h-10 px-3" loading={saving} onClick={openCamera}>Scan</Button>
      </div>
      {scanBillId && <Button type="button" variant="ghost" className="mb-5 min-h-12 w-full" disabled={saving} onClick={() => router.push(`/bills/${scanBillId}/items`)}>Continue to add items manually</Button>}
      <h2 className="mb-4">Create manually</h2>
      <form onSubmit={submit}>
        <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="name">Bill Name</label><Input id="name" data-testid="bill-name" required value={form.name} onChange={update("name")} placeholder="Dinner at Joe's" /></div>
        <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="date">Date</label><div className="relative"><CalendarDays className="absolute left-3 top-3 z-10 text-muted" size={18} /><Input className="pl-10" id="date" type="date" required value={form.date} onChange={update("date")} /></div></div>
        <div className="grid grid-cols-2 gap-3"><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="service">Service (%)</label><Input id="service" data-testid="bill-service" type="number" min="0" step=".01" value={form.service} onChange={update("service")} /></div><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="vat">VAT (%)</label><Input id="vat" data-testid="bill-vat" type="number" min="0" step=".01" value={form.vat} onChange={update("vat")} /></div></div>
        <Button type="submit" className="min-h-14 w-full" data-testid="create-bill" loading={saving}>Create Bill</Button>
      </form>
    </section>
  </main>;
}
export default function NewBillPage() { return <Protected><NewBillForm /></Protected>; }
