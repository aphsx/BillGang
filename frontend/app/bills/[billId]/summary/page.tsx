"use client";

import { useMemo } from "react";
import { CheckCircle2 } from "lucide-react";
import { useParams } from "next/navigation";
import { isLocalGuest, useAuth } from "@/lib/auth";
import { allItemsAssigned, assignedQuantity, billLineTotals } from "@/lib/billmath";
import { useI18n } from "@/lib/i18n";
import { MascotLoading } from "@/components/mascot-loading";
import { SummaryExitBar } from "@/components/static-chrome";
import { BillShareModal } from "@/components/bill-share-modal";
import { panelStyle } from "@/components/summary/constants";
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
        <div className="mx-auto w-full max-w-md px-4 py-8 pb-28">
          {error ? (
            <div className="w-full text-center" style={panelStyle}>
              <div className="tp-alert tp-alert-error mb-3" role="alert">
                {error}
              </div>
              <button type="button" className="tp-btn" onClick={() => void load()}>
                {locale === "th" ? "ลองอีกครั้ง" : "Try Again"}
              </button>
            </div>
          ) : (
            <MascotLoading fullScreen={false} />
          )}
        </div>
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
  const canMarkBillPaid =
    details.bill.status !== "settled" &&
    debts.transfers.length === 0 &&
    allItemsAssigned(details) &&
    user?.id === details.bill.created_by;

  return (
    <>
      <SummaryViewOnly active={viewOnly} />
      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <div
          className="receipt-title mb-4 truncate"
          style={{ fontWeight: 700, WebkitTextStroke: "0.35px currentColor" }}
        >
          {details.bill.name || t("summary.title")}
        </div>

        {persistSaving && (
          <div className="tp-alert mb-3" role="status">
            {locale === "th" ? "กำลังบันทึกเบื้องหลัง…" : "Saving in the background…"}
          </div>
        )}

        {error && (
          <div className="tp-alert tp-alert-error mb-3" role="alert">
            {error}
          </div>
        )}

        {unassignedCount > 0 && (
          <div className="tp-alert mb-3" role="status">
            {unassignedCount} {t("summary.unassignedCount")}
          </div>
        )}

        {details.bill.status === "settled" && (
          <div className="mb-3 flex items-center gap-2" style={panelStyle}>
            <CheckCircle2 size={18} />
            <strong style={{ fontSize: "14px" }}>{t("summary.allSettled")}</strong>
          </div>
        )}

        {/* Main bill receipt slip */}
        <BillReceiptSlip
          details={details}
          subtotal={subtotal}
          vat={vat}
          service={service}
          total={total}
          onViewReceipt={() => setReceiptLightbox(true)}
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

        {/* Pending payments and transfers panel */}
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
      </div>

      <SummaryExitBar onShare={() => setShareOpen(true)} />

      {/* Fullscreen receipt image lightbox */}
      {receiptLightbox && details.bill.receipt_image_url && (
        <ReceiptLightbox
          imageUrl={details.bill.receipt_image_url}
          onClose={() => setReceiptLightbox(false)}
        />
      )}

      {/* Confirmation modal for local offline settlement */}
      {transferToConfirm && (
        <TransferConfirmModal
          transfer={transferToConfirm}
          confirming={Boolean(confirmingTransfer)}
          fromName={personName(transferToConfirm.from_user_id)}
          toName={personName(transferToConfirm.to_user_id)}
          onConfirm={confirmLocalTransfer}
          onClose={() => setTransferToConfirm(null)}
        />
      )}

      {/* Bill share modal */}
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
    </>
  );
}

export default function SummaryPage() {
  const { user, loading } = useAuth();
  // No auth spinner: strangers and still-booting sessions read via public API.
  // Confirmed non-guest members get the interactive member view.
  const publicView = loading || !user || isLocalGuest(user);
  return <SummaryContent publicView={publicView} />;
}
