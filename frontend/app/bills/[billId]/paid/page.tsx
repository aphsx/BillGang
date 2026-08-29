"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, Upload, WalletCards } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useParams, useSearchParams } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { api, money } from "@/lib/api";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage } from "@/components/ui";
import type { Bill } from "@/lib/types";

function PaymentContent() {
  const { billId } = useParams<{ billId: string }>();
  const params = useSearchParams();
  const { user } = useAuth();
  const [bill, setBill] = useState<Bill | null>(null);
  const [qrData, setQrData] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [slip, setSlip] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const from = params.get("from") || user?.id || "";
  const to = params.get("to") || "";
  const amount = Number(params.get("amount") || 0);
  useEffect(() => { void api.bill(billId).then((result) => setBill(result.bill)).catch((err) => setError(err.message)); }, [billId]);
  async function createPayment() {
    if (!from || !to || !amount) { setError("This payment link is missing the payer details."); return; }
    setWorking(true); setError("");
    try { const result = await api.createPayment({ bill_id: billId, from_user_id: from, to_user_id: to, amount }); setQrData(result.qr_data); setPaymentId(result.payment.id); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not create payment"); }
    finally { setWorking(false); }
  }
  async function confirm() {
    if (!slip || !paymentId) return;
    setWorking(true); setError("");
    try { await api.confirmPayment(paymentId, slip); setQrData("confirmed"); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not upload slip"); }
    finally { setWorking(false); }
  }
  if (!bill) return <div className="grid min-h-[70vh] place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div>;
  return <main className="mx-auto min-h-screen w-full max-w-xl bg-bg px-5 pb-8"><BillNav bill={bill} title={`฿${amount.toFixed(2)}`} backHref={`/bills/${billId}/summary`} />{error && <ErrorMessage>{error}</ErrorMessage>}<section className="mx-auto my-4 w-full max-w-xl rounded-2xl border border-line bg-white p-5 shadow-[0_4px_16px_rgba(44,50,70,0.03)]">{qrData === "confirmed" ? <div className="px-2.5 py-[50px] text-center"><div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-[14px] bg-[#e8faf4] text-green"><CheckCircle2 /></div><h2>Payment submitted</h2><p className="mb-[22px] text-muted">The bill owner will review your slip. Your payment status is now pending confirmation.</p><Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-blue px-[17px] font-bold text-white" href={`/bills/${billId}/summary`}>Return to summary</Link></div> : <><div className="mb-[30px] mt-2 text-center"><div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-[14px] bg-soft text-blue"><WalletCards /></div><h2>Settle your share</h2><p className="text-muted">Send {money(amount)} to the other member, then upload your payment slip.</p></div>{qrData ? <div className="grid gap-4"><div className="grid place-items-center rounded-[14px] border border-line bg-white p-[22px]"><QRCodeSVG value={qrData} size={220} /></div><div className="rounded-xl bg-soft px-4 py-3 text-[13px] text-[#626b82]">Scan the QR with your banking app. When you’re done, upload the transfer slip below.</div><div className="max-w-full rounded-[13px] border border-dashed border-[#b9c2e8] bg-[#fafbff] p-6 text-center text-muted"><Upload size={21} /><br /><strong>Payment slip</strong><br /><input className="mt-3 max-w-full" type="file" accept="image/*,application/pdf" onChange={(e) => setSlip(e.target.files?.[0] || null)} /></div><Button className="min-h-[52px] w-full" loading={working} disabled={!slip} onClick={() => void confirm()}>Submit payment slip</Button></div> : <Button className="min-h-[52px] w-full" loading={working} onClick={() => void createPayment()}>Generate payment QR</Button>}</>}</section></main>;
}
function PaymentPageInner() { return <Suspense fallback={<div className="grid min-h-[70vh] place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div>}><PaymentContent /></Suspense>; }
export default function PaidPage() { return <Protected><PaymentPageInner /></Protected>; }
