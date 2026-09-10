"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Share2, UserCheck, X } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { api, money } from "@/lib/api";
import { billLineTotals } from "@/lib/billmath";
import type { BillDetails, DebtSummary, Payment, Transfer } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { BillShareModal } from "@/components/bill-share-modal";
import { Avatar, Button, Card, ErrorMessage } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

function transferPayment(payments: Payment[], transfer: Transfer) {
  return payments.find(
    (payment) =>
      payment.from_user_id === transfer.from_user_id &&
      payment.to_user_id === transfer.to_user_id &&
      payment.amount + 0.01 >= transfer.amount,
  );
}

function paymentHref(billId: string, transfer: Transfer, payment?: Payment) {
  const query = new URLSearchParams({
    from: transfer.from_user_id,
    to: transfer.to_user_id,
    amount: transfer.amount.toFixed(2),
  });
  if (payment) query.set("paymentId", payment.id);
  return `/bills/${billId}/paid?${query.toString()}`;
}

function assignedQuantity(item: BillDetails["items"][number]) {
  const assignments = item.item_assigns || [];
  if (assignments.length === 0) return 0;
  const hasExplicitQuantities = assignments.some(
    (assign) => assign.assigned_quantity !== null && assign.assigned_quantity !== undefined,
  );
  if (!hasExplicitQuantities) return item.quantity;
  return assignments.reduce((sum, assign) => sum + (assign.assigned_quantity || 0), 0);
}

function allItemsAssigned(details: BillDetails) {
  return details.items.length > 0 && details.items.every((item) => assignedQuantity(item) >= item.quantity);
}

function SummaryContent() {
  const { billId } = useParams<{ billId: string }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [debts, setDebts] = useState<DebtSummary | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [markingPaid, setMarkingPaid] = useState(false);
  const [confirmingTransfer, setConfirmingTransfer] = useState("");
  const [transferToConfirm, setTransferToConfirm] = useState<Transfer | null>(null);
  const [autoSettleAttempted, setAutoSettleAttempted] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [expandedPersons, setExpandedPersons] = useState<Record<string, boolean>>({});
  const [receiptLightbox, setReceiptLightbox] = useState(false);

  const togglePerson = (id: string) => {
    setExpandedPersons((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const load = useCallback(async () => {
    try {
      setError("");
      const [bill, debt, paymentResult] = await Promise.all([
        api.bill(billId),
        api.debts(billId),
        api.payments(billId),
      ]);
      setDetails(bill);
      setDebts(debt);
      setPayments(paymentResult.payments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load summary");
    }
  }, [billId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function choosePayer() {
    if (!user) return;
    try {
      await api.payer(billId, user.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set payer");
    }
  }

  const markBillPaid = useCallback(async () => {
    setMarkingPaid(true);
    setError("");
    try {
      const result = await api.markBillPaid(billId);
      setDetails((current) => current && { ...current, bill: result.bill });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark bill as paid");
    } finally {
      setMarkingPaid(false);
    }
  }, [billId]);

  useEffect(() => {
    if (
      !details ||
      !debts ||
      details.bill.status === "settled" ||
      details.members.length !== 1 ||
      debts.transfers.length > 0 ||
      !allItemsAssigned(details) ||
      autoSettleAttempted
    ) {
      return;
    }
    setAutoSettleAttempted(true);
    void markBillPaid();
  }, [autoSettleAttempted, debts, details, markBillPaid]);

  async function confirmLocalTransfer(transfer: Transfer) {
    const transferKey = `${transfer.from_user_id}-${transfer.to_user_id}`;
    setConfirmingTransfer(transferKey);
    setError("");
    try {
      await api.confirmLocalPayment({
        bill_id: billId,
        from_user_id: transfer.from_user_id,
        to_user_id: transfer.to_user_id,
      });
      setTransferToConfirm(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm payment");
    } finally {
      setConfirmingTransfer("");
    }
  }

  if (!details || !debts) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5">
        {error ? (
          <div className="grid min-h-screen place-items-center text-center">
            <div>
              <ErrorMessage>{error}</ErrorMessage>
              <Button onClick={() => void load()}>Try Again</Button>
            </div>
          </div>
        ) : (
          <div className="grid min-h-screen place-items-center">
            <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
          </div>
        )}
      </main>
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
  const personName = (id: string) =>
    details.members.find((member) => member.user_id === id)?.user.display_name || "Member";
  const personUser = (id: string) => details.members.find((member) => member.user_id === id)?.user;
  const outgoingTransfer = (id: string) =>
    debts.transfers.find((transfer) => transfer.from_user_id === id);
  const personAssignedDetails = (userId: string) =>
    details.items.flatMap((item) => {
      const assignment = item.item_assigns?.find((assign) => assign.user_id === userId);
      const legacyAssigned = details.assigns.some(
        (assign) => assign.user_id === userId && (assign.bill_item_id || assign.item_id) === item.id,
      );
      if (!assignment && !legacyAssigned) return [];
      const assignedQuantity = assignment?.assigned_quantity ?? (
        item.item_assigns && item.item_assigns.length > 0
          ? item.quantity / item.item_assigns.length
          : item.quantity
      );
      return [
        {
          id: item.id,
          name: item.name,
          quantity: assignedQuantity,
          price: assignedQuantity * item.unit_price,
        },
      ];
    });

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <BillNav
        bill={details.bill}
        title={t("summary.title")}
        action={
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1 text-sm font-bold text-blue hover:text-blue-dark transition-colors"
            title={t("summary.shareBill")}
          >
            <Share2 size={16} />
            <span>{t("summary.shareBill")}</span>
          </button>
        }
      />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {unassignedCount > 0 && (
        <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {unassignedCount} {t("summary.unassignedCount")}
        </div>
      )}
      <div className="grid items-start gap-4">
        {details.bill.status === "settled" && (
          <div className="flex items-center gap-3 rounded-2xl border border-green/30 bg-emerald-50 px-4 py-4 text-sm font-bold text-success">
            <CheckCircle2 size={22} /> {t("summary.allSettled")}
          </div>
        )}

        <Card className="p-4 sm:p-5">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-line/50 pb-3">
            <div className="min-w-0 flex-1 flex items-center gap-3">
              {details.bill.receipt_image_url && (
                <button
                  type="button"
                  onClick={() => setReceiptLightbox(true)}
                  className="h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-line/60 bg-soft shadow-xs hover:ring-2 hover:ring-blue/40 active:scale-95 transition-all"
                  title={t("summary.viewReceipt")}
                >
                  <img
                    src={details.bill.receipt_image_url}
                    alt="Receipt"
                    className="h-full w-full object-cover"
                  />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink truncate">
                  {details.bill.name || t("summary.title")}
                </h2>
                <span className="text-xs text-muted">
                  {details.items.length} {t("summary.items")}
                </span>
              </div>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                details.bill.status === "settled"
                  ? "bg-emerald-50 text-success font-semibold"
                  : "bg-blue/10 text-blue"
              }`}
            >
              {details.bill.status === "settled" ? (
                <>
                  <CheckCircle2 size={13} /> {t("home.settled")}
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-blue" /> {t("home.active")}
                </>
              )}
            </span>
          </div>

          {/* Items */}
          <div className="divide-y divide-line/30 py-1">
            {details.items.length === 0 ? (
              <p className="py-3 text-sm text-muted">{t("items.noItemsYet")}</p>
            ) : (
              details.items.map((item) => (
                <div className="flex items-baseline justify-between gap-3 py-2 text-sm" key={item.id}>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-ink">{item.name}</span>
                    <span className="ml-1.5 text-xs text-muted">×{item.quantity}</span>
                  </div>
                  <span className="font-semibold text-ink shrink-0">
                    {money(item.quantity * item.unit_price)}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Breakdown & Total */}
          {vat > 0 || service > 0 ? (
            <div className="space-y-1.5 border-t border-line/50 pt-3 text-sm">
              <div className="flex justify-between text-muted">
                <span>{t("summary.subtotal")}</span>
                <span className="font-medium text-ink">{money(subtotal)}</span>
              </div>
              {service > 0 && (
                <div className="flex justify-between text-muted">
                  <span>{t("summary.serviceCharge")} ({details.bill.service_charge_pct}%)</span>
                  <span className="font-medium text-ink">{money(service)}</span>
                </div>
              )}
              {vat > 0 && (
                <div className="flex justify-between text-muted">
                  <span>
                    {t("summary.vat")} ({details.bill.vat_pct}%{details.bill.charges_included ? ", included" : ""})
                  </span>
                  <span className="font-medium text-ink">{money(vat)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-line/40 pt-2.5">
                <span className="text-sm font-semibold text-muted">{t("summary.total")}</span>
                <strong className="text-xl font-bold text-blue tracking-tight">{money(total)}</strong>
              </div>
            </div>
          ) : (
            <div className="flex items-baseline justify-between border-t border-line/50 pt-3">
              <span className="text-sm font-semibold text-muted">{t("summary.total")}</span>
              <strong className="text-xl font-bold text-blue tracking-tight">{money(total)}</strong>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-3.5 flex flex-col gap-2">
            {details.bill.receipt_image_url && (
              <button
                type="button"
                onClick={() => setReceiptLightbox(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-line/70 bg-white py-2.5 text-xs font-semibold text-ink hover:bg-soft/40 transition-colors"
              >
                <img
                  src={details.bill.receipt_image_url}
                  alt=""
                  className="h-4 w-4 rounded-full object-cover border border-line/50"
                />
                <span>{t("summary.viewReceipt")}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-soft/60 py-2.5 text-xs font-semibold text-blue hover:bg-soft transition-colors"
            >
              <Share2 size={14} />
              <span>{t("summary.shareBill")}</span>
            </button>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          {/* Header: Title & Payer Pill */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-line/50 pb-3">
            <div>
              <h2 className="text-base font-bold text-ink">{t("summary.breakdownByPerson")}</h2>
              <span className="text-xs text-muted">
                {debts.per_person.length} {t("common.members")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue/10 px-2.5 py-1 text-xs font-semibold text-blue">
                <UserCheck size={13} />
                <span>{t("summary.payer")}: {personName(payerId)}</span>
              </span>
              {!details.bill.paid_by && (
                <button
                  type="button"
                  onClick={() => void choosePayer()}
                  className="rounded-full border border-blue/30 bg-white px-2.5 py-1 text-xs font-semibold text-blue hover:bg-soft/40 transition-colors"
                >
                  {t("summary.iPaid")}
                </button>
              )}
            </div>
          </div>

          {details.bill.status !== "settled" &&
            debts.transfers.length === 0 &&
            allItemsAssigned(details) &&
            user?.id === details.bill.created_by && (
              <Button className="mt-3.5 w-full" loading={markingPaid} onClick={() => void markBillPaid()}>
                <CheckCircle2 size={16} /> {t("summary.markPaid")}
              </Button>
            )}

          {/* Members List */}
          <div className="mt-3 space-y-2.5">
            {debts.per_person.map((person) => {
              const transfer = outgoingTransfer(person.user_id);
              const payment = transfer ? transferPayment(payments, transfer) : undefined;
              const isPayer = person.user_id === payerId;
              const status = isPayer || payment?.status === "confirmed"
                ? "Paid"
                : payment
                  ? "Payment pending"
                  : "Pending";
              const items = personAssignedDetails(person.user_id);
              const isExpanded = Boolean(expandedPersons[person.user_id]);

              return (
                <div
                  className="rounded-2xl border border-line/60 bg-white p-3.5 transition-all hover:border-line"
                  key={person.user_id}
                >
                  <div className="flex items-center justify-between gap-3">
                    {/* Member Info */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <Avatar size="normal" user={person.user || personUser(person.user_id)} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <strong className="text-sm font-semibold text-ink truncate">
                            {person.user?.display_name || person.user?.email || personName(person.user_id)}
                          </strong>
                          {isPayer && (
                            <span className="rounded-md bg-blue/10 px-1.5 py-0.5 text-[10px] font-bold text-blue">
                              {t("summary.payer")}
                            </span>
                          )}
                        </div>
                        {items.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => togglePerson(person.user_id)}
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted hover:text-blue transition-colors"
                          >
                            <span>{items.length} {t("summary.items")}</span>
                            <ChevronDown
                              size={12}
                              className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                            />
                          </button>
                        ) : (
                          <span className="text-xs text-muted">{t("items.noItemsYet")}</span>
                        )}
                      </div>
                    </div>

                    {/* Amount & Status Badge */}
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold text-ink">{money(person.owed)}</div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          status === "Paid"
                            ? "bg-emerald-50 text-success"
                            : status === "Payment pending"
                              ? "bg-blue/10 text-blue"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {status === "Paid" && <CheckCircle2 size={11} />}
                        {status === "Paid"
                          ? t("summary.paidBadge")
                          : status === "Payment pending"
                            ? t("paid.waitingPayerConfirm")
                            : t("summary.unpaidBadge")}
                      </span>
                    </div>
                  </div>

                  {/* Expanded Item Breakdown */}
                  {isExpanded && items.length > 0 && (
                    <div className="mt-3 divide-y divide-line/30 border-t border-line/40 pt-2 text-xs">
                      {items.map((item, idx) => (
                        <div key={`${item.id}-${idx}`} className="flex items-center justify-between py-1 text-muted">
                          <span className="truncate pr-2">
                            {item.name} <span className="text-muted/70">×{Number(item.quantity.toFixed(2))}</span>
                          </span>
                          <span className="font-medium text-ink shrink-0">{money(item.price)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between border-b border-line/50 pb-3">
            <div>
              <h2 className="text-base font-bold text-ink">{t("summary.pendingPayments")}</h2>
              <span className="text-xs text-muted">{t("paid.title")}</span>
            </div>
          </div>
          {debts.transfers.length === 0 ? (
            <div className="rounded-xl bg-soft/70 px-4 py-3 text-sm text-slate-500">
              {details.bill.status === "settled"
                ? t("summary.allSettled")
                : markingPaid
                  ? t("summary.markingPaid")
                  : t("summary.allSettled")}
            </div>
          ) : (
            <div className="divide-y divide-line/30">
              {debts.transfers.map((transfer, index) => {
                const payment = transferPayment(payments, transfer);
                const isMine = transfer.from_user_id === user?.id;
                const fromMember = details.members.find(
                  (member) => member.user_id === transfer.from_user_id,
                );
                const isLocalTransfer =
                  user?.id === details.bill.created_by &&
                  (fromMember?.role === "guest" ||
                    details.members.find((member) => member.user_id === transfer.to_user_id)?.role === "guest");
                const transferKey = `${transfer.from_user_id}-${transfer.to_user_id}`;
                return (
                  <div
                    className="flex items-center justify-between gap-3 py-3"
                    key={`${transfer.from_user_id}-${transfer.to_user_id}-${index}`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar user={personUser(transfer.from_user_id)} />
                      <span className="min-w-0">
                        <strong className="block truncate text-sm text-ink">{personName(transfer.from_user_id)}</strong>
                        <small className="block text-xs text-muted">
                          {t("summary.transferPrompt")} {personName(transfer.to_user_id)}
                        </small>
                      </span>
                    </span>
                    {payment?.status === "confirmed" ? (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-success">
                        {t("summary.paidBadge")}
                      </span>
                    ) : isLocalTransfer ? (
                      <Button
                        className="min-h-9 px-3 text-xs"
                        loading={confirmingTransfer === transferKey}
                        onClick={() => setTransferToConfirm(transfer)}
                      >
                        {t("summary.markPaid")}
                      </Button>
                    ) : isMine ? (
                      <Link
                        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-blue px-3.5 text-xs font-bold text-white hover:bg-blue-dark transition-colors"
                        href={paymentHref(billId, transfer, payment)}
                      >
                        {payment ? t("summary.confirmPayment") : money(transfer.amount)} <ArrowRight size={14} />
                      </Link>
                    ) : payment ? (
                      <span className="text-xs font-bold text-muted">{t("paid.waitingPayerConfirm")}</span>
                    ) : (
                      <span className="text-sm font-bold text-muted">{money(transfer.amount)}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
      {/* Receipt Lightbox */}
      {receiptLightbox && details.bill.receipt_image_url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4"
          onClick={() => setReceiptLightbox(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t("summary.viewReceipt")}
        >
          <button
            type="button"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 transition-colors"
            onClick={() => setReceiptLightbox(false)}
            aria-label={t("common.close")}
          >
            <X size={18} />
          </button>
          <img
            src={details.bill.receipt_image_url}
            alt="Receipt"
            className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {transferToConfirm && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/45 px-4 pb-5" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-blue">{t("summary.confirmPayment")}</p>
                <h2>{t("summary.markPaid")}?</h2>
              </div>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-full border-0 bg-soft text-muted"
                aria-label={t("common.close")}
                onClick={() => setTransferToConfirm(null)}
              >
                <X size={19} />
              </button>
            </div>
            <div className="mb-5 rounded-2xl bg-soft px-4 py-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-sm text-muted">{t("paid.amountToPay")}</span>
                <strong className="text-2xl text-blue">{money(transferToConfirm.amount)}</strong>
              </div>
              <div className="grid gap-1 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted">{t("paid.transferTo")}</span>
                  <strong>{personName(transferToConfirm.from_user_id)}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">➔</span>
                  <strong>{personName(transferToConfirm.to_user_id)}</strong>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className="min-h-12 rounded-2xl border border-line bg-white px-4 font-bold text-muted"
                disabled={Boolean(confirmingTransfer)}
                onClick={() => setTransferToConfirm(null)}
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="min-h-12 rounded-2xl border-0 bg-blue px-4 font-bold text-white disabled:opacity-50"
                disabled={Boolean(confirmingTransfer)}
                onClick={() => void confirmLocalTransfer(transferToConfirm)}
              >
                {confirmingTransfer ? t("common.saving") : t("summary.markPaid")}
              </button>
            </div>
          </div>
        </div>
      )}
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
    </main>
  );
}

export default function SummaryPage() {
  return (
    <Protected>
      <SummaryContent />
    </Protected>
  );
}
