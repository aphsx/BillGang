"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Upload, WalletCards } from "lucide-react";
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
  if (!bill) return <div className="screen-center"><span className="spinner" /></div>;
  return <main className="page"><BillNav bill={bill} /><section className="card form-card" style={{ width: "min(560px,100%)" }}><Link className="muted" href={`/bills/${billId}/summary`}><ArrowLeft size={15} /> Back to summary</Link>{error && <ErrorMessage>{error}</ErrorMessage>}{qrData === "confirmed" ? <div className="empty-state" style={{ border: 0, padding: "50px 10px" }}><div className="empty-icon" style={{ color: "var(--green)", background: "#e8faf4" }}><CheckCircle2 /></div><h2>Payment submitted</h2><p>The bill owner will review your slip. Your payment status is now pending confirmation.</p><Link className="button button-primary" href={`/bills/${billId}/summary`}>Return to summary</Link></div> : <><div className="auth-heading" style={{ marginTop: 28 }}><div className="stat-icon" style={{ margin: "0 auto 18px" }}><WalletCards /></div><h2>Settle your share</h2><p className="muted">Send {money(amount)} to the other member, then upload your payment slip.</p></div>{qrData ? <div className="grid"><div className="qr-box"><QRCodeSVG value={qrData} size={220} /></div><div className="notice">Scan the QR with your banking app. When you’re done, upload the transfer slip below.</div><div className="dropzone"><Upload size={21} /><br /><strong>Payment slip</strong><br /><input type="file" accept="image/*,application/pdf" onChange={(e) => setSlip(e.target.files?.[0] || null)} /></div><Button className="button-large" loading={working} disabled={!slip} onClick={() => void confirm()}>Submit payment slip</Button></div> : <Button className="button-large" loading={working} onClick={() => void createPayment()}>Generate payment QR</Button>}</>}</section></main>;
}
function PaymentPageInner() { return <Suspense fallback={<div className="screen-center"><span className="spinner" /></div>}><PaymentContent /></Suspense>; }
export default function PaidPage() { return <Protected><PaymentPageInner /></Protected>; }
