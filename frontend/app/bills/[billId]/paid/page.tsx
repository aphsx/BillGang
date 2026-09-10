"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, Download, UserRound, WalletCards } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage, downloadSvg } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import type { Bill, Payment, User } from "@/lib/types";

function PaymentContent() {
  const { billId } = useParams<{ billId: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { t } = useI18n();
  const [bill, setBill] = useState<Bill | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [toUser, setToUser] = useState<User | null>(null);
  const [qrData, setQrData] = useState<string | null>(null);
  const amountParam = Number(params.get("amount") || 0);
  const [amount, setAmount] = useState(amountParam);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [billSettled, setBillSettled] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const from = params.get("from") || user?.id || "";
  const to = params.get("to") || "";
  const paymentId = params.get("paymentId") || "";

  useEffect(() => {
    let cancelled = false;
    async function loadPayment() {
      setLoading(true);
      setError("");
      try {
        if (paymentId) {
          const [billResult, paymentResult] = await Promise.all([
            api.bill(billId),
            api.payment(paymentId),
          ]);
          if (cancelled) return;
          if (paymentResult.payment.bill_id !== billId) {
            throw new Error("This payment does not belong to this bill.");
          }
          if (
            billResult.members.length <= 1 ||
            paymentResult.payment.from_user_id === paymentResult.payment.to_user_id
          ) {
            router.replace(`/bills/${billId}/summary`);
            return;
          }
          setBill(billResult.bill);
          setPayment(paymentResult.payment);
          setAmount(paymentResult.payment.amount);
          setToUser(paymentResult.payment.to_user || null);
          setQrData(paymentResult.qr_data);
          setConfirmed(paymentResult.payment.status === "confirmed");
          return;
        }

        if (!from || !to || !Number.isFinite(amountParam) || amountParam <= 0) {
          throw new Error("This payment link is missing the payer details.");
        }
        const billResult = await api.bill(billId);
        if (billResult.members.length <= 1 || from === to) {
          router.replace(`/bills/${billId}/summary`);
          return;
        }
        const paymentResult = await api.createPayment({
          bill_id: billId,
          from_user_id: from,
          to_user_id: to,
          amount: amountParam,
        });
        if (cancelled) return;
        setBill(billResult.bill);
        setPayment(paymentResult.payment);
        setAmount(paymentResult.amount);
        setToUser(paymentResult.to_user);
        setQrData(paymentResult.qr_data);
        setConfirmed(paymentResult.payment.status === "confirmed");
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
  }, [amountParam, billId, from, paymentId, retryKey, router, to]);

  async function confirmPayment() {
    if (!payment || payment.status === "confirmed") return;
    setWorking(true);
    setError("");
    try {
      const result = await api.confirmPayment(payment.id);
      setPayment(result.payment);
      setConfirmed(true);
      setBillSettled(result.bill_settled);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment");
    } finally {
      setWorking(false);
    }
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
  const isPayer = payment?.from_user_id === user?.id;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg pb-8">
      <BillNav
        bill={bill}
        title={`฿${amount.toFixed(2)}`}
        backHref={`/bills/${billId}/summary`}
        action={saveAction}
      />
      <div className="px-5">
        {error && <ErrorMessage>{error}</ErrorMessage>}
        {loading ? (
          <div className="grid min-h-[70vh] place-items-center">
            <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
          </div>
        ) : confirmed ? (
          <div className="grid min-h-[70vh] place-items-center text-center">
            <div>
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-success">
                <CheckCircle2 size={30} />
              </div>
              <h2 className="text-xl font-bold">{t("summary.confirmPayment")}</h2>
              <p className="mb-6 text-muted">
                {billSettled
                  ? t("summary.allSettled")
                  : t("paid.paymentRecorded")}
              </p>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-blue px-5 font-bold text-white"
                href={`/bills/${billId}/summary`}
              >
                {t("summary.title")}
              </Link>
            </div>
          </div>
        ) : !qrData ? (
          <div className="grid min-h-[70vh] place-items-center text-center">
            <div>
              <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-blue">
                <WalletCards size={25} />
              </div>
              <h2 className="text-xl font-bold">{t("profile.promptpayNumber")}</h2>
              <p className="mb-6 text-muted">
                {toUser?.display_name || t("common.member")} {t("summary.noPayerYet")}
              </p>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-blue px-4 font-bold text-white"
                href={`/bills/${billId}/summary`}
              >
                {t("common.back")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 pt-5">
            <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-soft px-4 py-2.5 text-sm font-semibold text-blue">
              <UserRound size={18} />
              {t("paid.transferTo")} {toUser?.display_name || t("common.member")}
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

            <div className="rounded-2xl bg-soft px-4 py-4 text-center text-sm text-slate-600">
              {t("paid.saveQr")}
            </div>

            {isPayer ? (
              <div className="sticky bottom-0 z-10 -mx-5 grid gap-3 bg-bg px-5 pb-4 pt-1">
                <Button className="min-h-14 w-full" loading={working} onClick={() => void confirmPayment()}>
                  {working ? t("paid.confirming") : t("paid.confirmPaid")}
                </Button>
              </div>
            ) : (
              <div className="rounded-2xl bg-white px-4 py-4 text-center text-sm font-semibold text-muted">
                {t("paid.waitingPayerConfirm")}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

function PaymentPageInner() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center">
          <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
        </div>
      }
    >
      <PaymentContent />
    </Suspense>
  );
}

export default function PaidPage() {
  return (
    <Protected>
      <PaymentPageInner />
    </Protected>
  );
}
