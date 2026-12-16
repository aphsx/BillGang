"use client";

import Link from "next/link";
import { useMemo } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { allItemsAssigned, assignedQuantity, billLineTotals } from "@/lib/billmath";
import { useI18n } from "@/lib/i18n";
import { MascotLoading } from "@/components/mascot-loading";
import { SummaryExitBar } from "@/components/static-chrome";
import { BillShareModal } from "@/components/bill-share-modal";
import { useBillSummary } from "@/components/summary/use-bill-summary";
import { BillReceiptSlip } from "@/components/summary/bill-receipt-slip";
import { BillPersonBreakdown } from "@/components/summary/bill-person-breakdown";
import { BillPendingTransfers } from "@/components/summary/bill-pending-transfers";
import { personName as labelFor } from "@/components/ui";
import { ReceiptLightbox } from "@/components/summary/receipt-lightbox";
import { TransferConfirmModal } from "@/components/summary/transfer-confirm-modal";
import { SummaryViewOnly } from "@/components/app-frame";

function SummaryContent({ publicView }: { publicView: boolean }) {
  const { billId } = useParams<{ billId: string }>();
  const { user: authUser } = useAuth();
  const { t, locale } = useI18n();

  const {
    user,
    viewOnly,
    details,
    debts,
    payments,
    error,
    markingPaid,
    joining,
    confirmingTransfer,
    transferToConfirm,
    setTransferToConfirm,
    shareOpen,
    setShareOpen,
    expandedPersons,
    togglePerson,
    receiptLightbox,
    setReceiptLightbox,
    persistSaving,
    load,
    markBillPaid,
    joinBill,
    confirmLocalTransfer,
  } = useBillSummary({ billId, publicView, authUser });

  const personMap = useMemo(() => {
    if (!details) return new Map();
    return new Map(details.members.map((m) => [m.user_id, m.user]));
  }, [details]);

  const personName = (id: string) => {
    const u = personMap.get(id);
    return labelFor(u, t("common.member"));
  };

  const personUser = (id: string) => personMap.get(id);

  if (!details || !debts) {
    return (
      <>
        <SummaryViewOnly active={viewOnly} />
        <main className="mx-auto w-full max-w-md px-4 py-8 pb-28">
          {error ? (
            <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-2xs">
              <div
                className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                role="alert"
              >
                {error}
              </div>
              <button
                type="button"
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
                onClick={() => void load()}
              >
                {locale === "th" ? "ลองอีกครั้ง" : "Try Again"}
              </button>
            </div>
          ) : (
            <MascotLoading fullScreen={false} />
          )}
        </main>
        <SummaryExitBar shareDisabled />
      </>
    );
  }

  const subtotal = details.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const { vat, service, total } = billLineTotals(
    subtotal,
    details.bill.vat_pct,
    details.bill.service_charge_pct,
    {
      receiptTotal: details.bill.receipt_total ?? undefined,
      chargesIncluded: details.bill.charges_included,
    },
  );
  const unassignedCount = details.items.filter((item) => assignedQuantity(item) < item.quantity).length;
  const payerId = details.bill.paid_by || details.bill.created_by;
  const isMember = Boolean(user && details.members.some((m) => m.user_id === user.id));
  const canMarkBillPaid =
    details.bill.status !== "settled" &&
    debts.transfers.length === 0 &&
    allItemsAssigned(details) &&
    user?.id === details.bill.created_by;

  return (
    <>
      <SummaryViewOnly active={viewOnly} />
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="m-0 truncate text-lg font-bold text-slate-900">
            {details.bill.name || t("summary.title")}
          </h1>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              details.bill.status === "settled"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-blue-50 text-blue-700"
            }`}
          >
            {details.bill.status === "settled" ? t("home.settled") : t("home.active")}
          </span>
        </div>

        {persistSaving && (
          <div
            className="mb-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-800"
            role="status"
          >
            {locale === "th" ? "กำลังบันทึกเบื้องหลัง…" : "Saving in the background…"}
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

        {unassignedCount > 0 && (
          <div
            className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
            role="status"
          >
            <span className="flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0 text-amber-600" />
              <span>
                {unassignedCount} {t("summary.unassignedCount")}
              </span>
            </span>
            {!viewOnly && (
              <Link
                href={`/bills/${billId}/assign`}
                className="shrink-0 font-semibold text-amber-900 underline"
              >
                {locale === "th" ? "ไปแบ่ง" : "Assign"}
              </Link>
            )}
          </div>
        )}

        {details.bill.status === "settled" && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-semibold text-emerald-800">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            <span>{t("summary.allSettled")}</span>
          </div>
        )}

        {!viewOnly && user && !isMember && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-blue-900">
            <span>
              {locale === "th"
                ? "คุณกำลังดูบิลผ่านลิงก์ (ยังไม่ได้เข้าร่วมบิล)"
                : "Viewing via link (not in this bill yet)"}
            </span>
            <button
              type="button"
              disabled={joining}
              onClick={() => void joinBill()}
              data-testid="join-bill-button"
              className="shrink-0 cursor-pointer rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {joining ? t("join.joining") : t("join.joinButton")}
            </button>
          </div>
        )}

        {/* Pending transfers first so users immediately see who owes whom */}
        <BillPendingTransfers
          billId={billId}
          details={details}
          debts={debts}
          payments={payments}
          user={user}
          viewOnly={viewOnly}
          markingPaid={markingPaid}
          confirmingTransfer={confirmingTransfer}
          onSelectTransferToConfirm={(tr) => setTransferToConfirm(tr)}
          getPersonName={personName}
          getPersonUser={personUser}
        />

        {/* Person breakdown panel */}
        <BillPersonBreakdown
          details={details}
          debts={debts}
          payments={payments}
          payerId={payerId}
          payerDisplayName={personName(payerId)}
          canMarkBillPaid={canMarkBillPaid}
          markingPaid={markingPaid}
          onMarkBillPaid={() => void markBillPaid()}
          expandedPersons={expandedPersons}
          onTogglePerson={togglePerson}
          getPersonUser={personUser}
          getPersonName={personName}
        />

        {/* Main bill receipt details */}
        <BillReceiptSlip
          details={details}
          subtotal={subtotal}
          vat={vat}
          service={service}
          total={total}
          onViewReceipt={() => setReceiptLightbox(true)}
        />
      </main>

      <SummaryExitBar onShare={() => setShareOpen(true)} />

      <BillShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        details={details}
        debts={debts}
        payments={payments}
        subtotal={subtotal}
        vat={vat}
        service={service}
        total={total}
      />

      {receiptLightbox && details.bill.receipt_image_url && (
        <ReceiptLightbox
          imageUrl={details.bill.receipt_image_url}
          onClose={() => setReceiptLightbox(false)}
        />
      )}

      {transferToConfirm && (
        <TransferConfirmModal
          transfer={transferToConfirm}
          confirming={
            confirmingTransfer ===
            `${transferToConfirm.from_user_id}-${transferToConfirm.to_user_id}`
          }
          fromName={personName(transferToConfirm.from_user_id)}
          toName={personName(transferToConfirm.to_user_id)}
          onConfirm={confirmLocalTransfer}
          onClose={() => setTransferToConfirm(null)}
        />
      )}
    </>
  );
}

export default function SummaryPage() {
  return <SummaryContent publicView={false} />;
}
