"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, Download, Upload, UserRound } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useParams, useSearchParams } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage, downloadSvg } from "@/components/ui";
import type { Bill, User } from "@/lib/types";

function PaymentContent() {
  const { billId } = useParams<{ billId: string }>();
  const params = useSearchParams();
  const { user } = useAuth();
  const [bill, setBill] = useState<Bill | null>(null);
  const [qrData, setQrData] = useState<string | null>(null);
  const [toUser, setToUser] = useState<User | null>(null);
  const [paymentId, setPaymentId] = useState("");
  const [slip, setSlip] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const from = params.get("from") || user?.id || "";
  const to = params.get("to") || "";
  const amount = Number(params.get("amount") || 0);

  useEffect(() => {
    if (!slip || !slip.type.startsWith("image/")) {
      setSlipPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(slip);
    setSlipPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [slip]);

  useEffect(() => {
    let cancelled = false;
    async function loadPayment() {
      setLoading(true);
      setError("");
      if (!from || !to || !Number.isFinite(amount) || amount <= 0) {
        setError("This payment link is missing the payer details.");
        setLoading(false);
        return;
      }
      try {
        const [billResult, paymentResult] = await Promise.all([
          api.bill(billId),
          api.createPayment({
            bill_id: billId,
            from_user_id: from,
            to_user_id: to,
            amount,
          }),
        ]);
        if (cancelled) return;
        setBill(billResult.bill);
        setToUser(paymentResult.to_user);
        setQrData(paymentResult.qr_data);
        setPaymentId(paymentResult.payment.id);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not create payment");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPayment();
    return () => {
      cancelled = true;
    };
  }, [amount, billId, from, retryKey, to]);

  async function confirm() {
    if (!slip || !paymentId) return;
    setWorking(true); setError("");
    try { await api.confirmPayment(paymentId, slip); setSubmitted(true); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not upload slip"); }
    finally { setWorking(false); }
  }

  if (!bill) {
    return (
      <div className="grid min-h-screen place-items-center px-5 text-center">
        {loading ? (
          <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
        ) : (
          <div>
            {error && <ErrorMessage>{error}</ErrorMessage>}
            <Button onClick={() => setRetryKey((key) => key + 1)}>Try Again</Button>
          </div>
        )}
      </div>
    );
  }

  const saveAction = qrData ? (
    <button
      className="grid h-10 w-10 place-items-center rounded-xl border-0 bg-transparent text-blue hover:bg-soft"
      aria-label="Save QR code"
      title="Save QR code"
      onClick={() => downloadSvg("payment-qr", `billgang_qr_${amount.toFixed(2)}.svg`)}
    >
      <Download size={20} />
    </button>
  ) : null;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg pb-8">
      <BillNav
        bill={bill}
        title={`฿${params.get("amount") || amount.toFixed(2)}`}
        backHref={`/bills/${billId}/summary`}
        action={saveAction}
      />
      <div className="px-5">
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {loading ? (
          <div className="grid min-h-[70vh] place-items-center">
            <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
          </div>
        ) : !qrData ? (
          <div className="grid min-h-[70vh] place-items-center text-center">
            <div>
              <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-blue">▣</div>
              <h2>No PromptPay number set</h2>
              <p className="mb-6 text-muted">
                {toUser?.display_name || "The recipient"} has not added a PromptPay number yet.
              </p>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-blue px-4 font-bold text-white"
                href={`/bills/${billId}/summary`}
              >
                Go Back
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 pt-5">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-soft px-4 py-2.5 text-sm font-semibold text-blue">
              <UserRound size={18} />
              Pay to {toUser?.display_name || "Member"}
            </div>

            <section className="overflow-hidden rounded-2xl bg-white shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
              <Image
                src="/payment/header.png"
                alt="Thai QR Payment PromptPay"
                width={1000}
                height={418}
                className="block h-auto w-full"
                priority
              />
              <div className="flex justify-center p-5">
                <div className="relative rounded-lg border border-[#dcdfea] bg-white p-3">
                  <QRCodeSVG id="payment-qr" value={qrData} size={180} includeMargin />
                  <Image
                    src="/payment/logo.png"
                    alt=""
                    width={48}
                    height={36}
                    className="absolute bottom-1.5 left-1/2 h-8 w-auto -translate-x-1/2 bg-white px-0.5"
                  />
                </div>
              </div>
            </section>

            {!submitted ? (
              <label
                htmlFor="payment-slip"
                className={`grid cursor-pointer gap-3 rounded-2xl border bg-white p-6 text-center ${
                  slip ? "border-2 border-success" : "border-line"
                }`}
              >
                {slipPreview ? (
                  <Image
                    src={slipPreview}
                    alt="Selected payment slip"
                    width={640}
                    height={360}
                    unoptimized
                    className="h-40 w-full rounded-xl object-cover"
                  />
                ) : (
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-soft text-blue">
                    <Upload size={28} />
                  </span>
                )}
                <strong className={slip ? "text-success" : "text-ink"}>
                  {slip ? "Slip selected" : "Upload transfer slip"}
                </strong>
                <span className="text-sm text-muted">
                  {slip ? "Tap to change slip" : "Tap to choose a slip from gallery"}
                </span>
                <input
                  id="payment-slip"
                  className="hidden"
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(event) => setSlip(event.target.files?.[0] || null)}
                />
              </label>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-emerald-50 p-4 text-sm font-semibold text-success">
                {slipPreview && (
                  <Image
                    src={slipPreview}
                    alt=""
                    width={56}
                    height={56}
                    unoptimized
                    className="h-14 w-14 rounded-lg object-cover"
                  />
                )}
                <span className="flex-1">Slip uploaded. Waiting for recipient review</span>
                <CheckCircle2 size={28} />
              </div>
            )}

            <div className="sticky bottom-0 z-10 -mx-5 grid gap-3 bg-bg px-5 pb-4 pt-1">
              {submitted ? (
                <Link
                  className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-blue px-4 font-bold text-white"
                  href={`/bills/${billId}/summary`}
                >
                  Done
                </Link>
              ) : (
                <Button
                  className={`min-h-14 w-full ${slip ? "bg-success hover:bg-success" : "bg-[#dcdfea]"}`}
                  loading={working}
                  disabled={!slip}
                  onClick={() => void confirm()}
                >
                  {slip ? "Confirm Slip" : "Select a slip above first"}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
function PaymentPageInner() { return <Suspense fallback={<div className="grid min-h-screen place-items-center"><span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" /></div>}><PaymentContent /></Suspense>; }
export default function PaidPage() { return <Protected><PaymentPageInner /></Protected>; }
