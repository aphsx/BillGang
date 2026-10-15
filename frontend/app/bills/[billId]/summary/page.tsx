"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Share2, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, money } from "@/lib/api";
import { billLineTotals } from "@/lib/billmath";
import type { BillDetails, DebtSummary, Payment, Transfer } from "@/lib/types";
import { BillShareModal } from "@/components/bill-share-modal";
import { Avatar, shortName } from "@/components/ui";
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

/** Plain paper panel — not a receipt slip. */
const panelStyle = {
  background: "var(--paper)",
  color: "var(--ink)",
  border: "none",
  padding: "14px",
  boxShadow: "4px 5px 0 rgba(35, 33, 30, 0.12)",
} as const;

function SummaryContent({ publicView }: { publicView: boolean }) {
  const { billId } = useParams<{ billId: string }>();
  const { user: authUser } = useAuth();
  const [forcedViewOnly, setForcedViewOnly] = useState(false);
  const viewOnly = publicView || forcedViewOnly;
  const user = viewOnly ? null : authUser;
  const { t, locale, setLocale } = useI18n();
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
    const loadPublic = async () => {
      const result = await api.publicBill(billId);
      setDetails(result.details);
      setDebts(result.debts);
      setPayments(result.payments);
    };
    try {
      setError("");
      if (publicView || forcedViewOnly) {
        await loadPublic();
        return;
      }
      try {
        const [bill, debt, paymentResult] = await Promise.all([
          api.bill(billId),
          api.debts(billId),
          api.payments(billId),
        ]);
        setDetails(bill);
        setDebts(debt);
        setPayments(paymentResult.payments);
      } catch (err) {
        // Logged in but not a member of this bill: fall back to read-only view.
        if (err instanceof Error && err.message === "Forbidden") {
          setForcedViewOnly(true);
          await loadPublic();
          return;
        }
        throw err;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load summary");
    }
  }, [billId, publicView, forcedViewOnly]);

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
      viewOnly ||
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
  }, [autoSettleAttempted, debts, details, markBillPaid, viewOnly]);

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

  const paperBtn = {
    minHeight: "32px",
    padding: "0 10px",
    fontSize: "12px",
    boxShadow: "none",
  } as const;

  if (!details || !debts) {
    return (
      <div className="tp-desk grid min-h-screen place-items-center px-4">
        {error ? (
          <div className="w-full max-w-md text-center" style={panelStyle}>
            <div className="tp-alert tp-alert-error mb-3" role="alert">
              {error}
            </div>
            <button type="button" className="tp-btn" onClick={() => void load()}>
              {locale === "th" ? "ลองอีกครั้ง" : "Try Again"}
            </button>
          </div>
        ) : (
          <div
            className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--rule)] border-t-[var(--accent)]"
            aria-label="loading"
          />
        )}
      </div>
    );
  }

  const subtotal = details.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const { vat, service, discount, total } = billLineTotals(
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
    details.members.find((member) => member.user_id === id)?.user.display_name ||
    details.members.find((member) => member.user_id === id)?.user.email ||
    t("common.member");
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
      const qty =
        assignment?.assigned_quantity ??
        (item.item_assigns && item.item_assigns.length > 0
          ? item.quantity / item.item_assigns.length
          : item.quantity);
      return [
        {
          id: item.id,
          name: item.name,
          quantity: qty,
          price: qty * item.unit_price,
        },
      ];
    });
  const canMarkBillPaid =
    details.bill.status !== "settled" &&
    debts.transfers.length === 0 &&
    allItemsAssigned(details) &&
    user?.id === details.bill.created_by;

  return (
    <div className="tp-desk min-h-screen">
      <header className="tp-printer sticky top-0 z-40 w-full">
        <div
          className="tp-printer-in mx-auto w-full max-w-md"
          style={{ padding: "12px 16px 14px" }}
        >
          {viewOnly ? (
            <span
              className="tp-brand"
              style={{
                color: "var(--on-slot)",
                fontFamily: "var(--font-mono)",
                fontSize: "14px",
              }}
            >
              BILLGANG · {locale === "th" ? "ดูอย่างเดียว" : "View only"}
            </span>
          ) : (
            <Link
              href={`/bills/${billId}/assign`}
              className="tp-brand"
              style={{
                color: "var(--on-slot)",
                fontFamily: "var(--font-mono)",
                fontSize: "14px",
                textDecoration: "none",
              }}
            >
              ← {t("common.back")}
            </Link>
          )}
          <nav className="tp-nav" style={{ gap: "8px" }}>
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-btn tp-btn-paper"
              style={paperBtn}
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <div
          className="receipt-title mb-4 truncate"
          style={{ fontWeight: 700, WebkitTextStroke: "0.35px currentColor" }}
        >
          {details.bill.name || t("summary.title")}
        </div>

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

        {/* Main bill — only this uses slip / receipt style */}
        <div
          className="tp-slip tp-tear-bot mb-8"
          style={{
            padding: "14px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <div className="mb-3 flex items-center gap-3 border-b-2 border-[var(--ink)] pb-3">
            {details.bill.receipt_image_url && (
              <button
                type="button"
                onClick={() => setReceiptLightbox(true)}
                className="h-11 w-11 shrink-0 cursor-pointer overflow-hidden border-2 border-[var(--ink)] bg-[var(--paper-shade)] p-0"
                title={t("summary.viewReceipt")}
              >
                <img
                  src={details.bill.receipt_image_url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </button>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold" style={{ fontSize: "15px" }}>
                {details.bill.name || t("summary.title")}
              </div>
              <div className="tp-faded" style={{ fontSize: "12px" }}>
                {details.items.length} {t("summary.items")} ·{" "}
                {details.bill.status === "settled" ? t("home.settled") : t("home.active")}
              </div>
            </div>
          </div>

          <ul className="m-0 grid list-none gap-0 p-0">
            {details.items.length === 0 ? (
              <li className="tp-faded py-2" style={{ fontSize: "13px" }}>
                {t("items.noItemsYet")}
              </li>
            ) : (
              details.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-baseline justify-between gap-3 py-1.5"
                  style={{ fontSize: "13px" }}
                >
                  <span className="min-w-0 truncate">
                    {item.name}
                    <span className="tp-faded ml-1">×{item.quantity}</span>
                  </span>
                  <strong className="shrink-0">{money(item.quantity * item.unit_price)}</strong>
                </li>
              ))
            )}
          </ul>

          <div
            className="mt-2 grid gap-1 border-t-2 border-dashed border-[var(--ink)] pt-2"
            style={{ fontSize: "13px" }}
          >
            {(vat > 0 || service > 0 || discount > 0) && (
              <>
                <div className="tp-soft flex justify-between gap-3">
                  <span>{t("summary.subtotal")}</span>
                  <span>{money(subtotal)}</span>
                </div>
                {service > 0 && (
                  <div className="tp-soft flex justify-between gap-3">
                    <span>
                      {t("summary.serviceCharge")} ({details.bill.service_charge_pct}%)
                    </span>
                    <span>{money(service)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="tp-soft flex justify-between gap-3">
                    <span>{locale === "th" ? "ส่วนลด" : "Discount"}</span>
                    <span>−{money(discount)}</span>
                  </div>
                )}
                {vat > 0 && (
                  <div className="tp-soft flex justify-between gap-3">
                    <span>
                      {t("summary.vat")} ({details.bill.vat_pct}%
                      {details.bill.charges_included ? ", included" : ""})
                    </span>
                    <span>{money(vat)}</span>
                  </div>
                )}
              </>
            )}
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <span className="font-bold">{t("summary.total")}</span>
              <strong style={{ fontSize: "20px", color: "var(--accent)" }}>{money(total)}</strong>
            </div>
          </div>
        </div>

        {/* Person breakdown — plain box, not slip */}
        <div className="mb-3" style={panelStyle}>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2 pb-3" style={{ borderBottom: "1px dashed var(--rule)" }}>
            <div>
              <div className="font-bold" style={{ fontSize: "15px" }}>
                {t("summary.breakdownByPerson")}
              </div>
              <div className="tp-faded" style={{ fontSize: "12px" }}>
                {debts.per_person.length} {t("common.members")}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 px-2 py-1"
                style={{
                  fontSize: "11px",
                  background: "var(--paper-shade)",
                }}
              >
                {t("summary.payer")}: {shortName(personUser(payerId)) || personName(payerId)}
              </span>
              {!viewOnly && !details.bill.paid_by && (
                <button
                  type="button"
                  className="tp-btn tp-btn-paper cursor-pointer"
                  onClick={() => void choosePayer()}
                  style={{
                    minHeight: "28px",
                    padding: "0 10px",
                    fontSize: "11px",
                    boxShadow: "none",
                  }}
                >
                  {t("summary.iPaid")}
                </button>
              )}
            </div>
          </div>

          {canMarkBillPaid && (
            <button
              type="button"
              className="tp-btn mb-3 w-full cursor-pointer"
              disabled={markingPaid}
              onClick={() => void markBillPaid()}
              style={{ minHeight: "40px", justifyContent: "center", fontSize: "13px" }}
            >
              <CheckCircle2 size={16} />
              {markingPaid ? t("summary.markingPaid") : t("summary.markPaid")}
            </button>
          )}

          <ul className="m-0 grid list-none gap-2 p-0">
            {debts.per_person.map((person) => {
              const transfer = outgoingTransfer(person.user_id);
              const payment = transfer ? transferPayment(payments, transfer) : undefined;
              const isPayer = person.user_id === payerId;
              const status =
                isPayer || payment?.status === "confirmed"
                  ? "Paid"
                  : payment
                    ? "Payment pending"
                    : "Pending";
              const items = personAssignedDetails(person.user_id);
              const isExpanded = Boolean(expandedPersons[person.user_id]);

              return (
                <li
                  key={person.user_id}
                  className="px-3 py-2.5"
                  style={{ background: "var(--paper-shade)" }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <Avatar size="normal" user={person.user || personUser(person.user_id)} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="truncate" style={{ fontSize: "14px" }}>
                            {person.user?.display_name ||
                              person.user?.email ||
                              personName(person.user_id)}
                          </strong>
                          {isPayer && (
                            <span
                              className="tp-faded px-1.5 py-0.5"
                              style={{ fontSize: "10px", background: "var(--paper)" }}
                            >
                              {t("summary.payer")}
                            </span>
                          )}
                        </div>
                        {items.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => togglePerson(person.user_id)}
                            className="tp-soft mt-0.5 inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0"
                            style={{ fontSize: "12px" }}
                          >
                            <span>
                              {items.length} {t("summary.items")}
                            </span>
                            <ChevronDown
                              size={12}
                              className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                            />
                          </button>
                        ) : (
                          <span className="tp-faded" style={{ fontSize: "12px" }}>
                            {t("items.noItemsYet")}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-bold" style={{ fontSize: "15px" }}>
                        {money(person.owed)}
                      </div>
                      <span className="tp-faded" style={{ fontSize: "11px" }}>
                        {status === "Paid"
                          ? t("summary.paidBadge")
                          : status === "Payment pending"
                            ? t("paid.waitingPayerConfirm")
                            : t("summary.unpaidBadge")}
                      </span>
                    </div>
                  </div>

                  {isExpanded && items.length > 0 && (
                    <ul
                      className="m-0 mt-2 grid list-none gap-1 border-t border-[var(--rule)] p-0 pt-2"
                      style={{ fontSize: "12px" }}
                    >
                      {items.map((item, idx) => (
                        <li
                          key={`${item.id}-${idx}`}
                          className="tp-soft flex items-center justify-between gap-2"
                        >
                          <span className="min-w-0 truncate">
                            {item.name}{" "}
                            <span className="tp-faded">×{Number(item.quantity.toFixed(2))}</span>
                          </span>
                          <span className="shrink-0 font-medium" style={{ color: "var(--ink)" }}>
                            {money(item.price)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Pending payments — plain box, not slip */}
        <div className="mb-3" style={panelStyle}>
          <div className="mb-3 pb-3" style={{ borderBottom: "1px dashed var(--rule)" }}>
            <div className="font-bold" style={{ fontSize: "15px" }}>
              {t("summary.pendingPayments")}
            </div>
            <div className="tp-faded" style={{ fontSize: "12px" }}>
              {t("paid.title")}
            </div>
          </div>

          {debts.transfers.length === 0 ? (
            <p
              className="tp-soft m-0 px-3 py-2.5"
              style={{
                fontSize: "13px",
                background: "var(--paper-shade)",
              }}
            >
              {details.bill.status === "settled"
                ? t("summary.allSettled")
                : markingPaid
                  ? t("summary.markingPaid")
                  : t("summary.allSettled")}
            </p>
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {debts.transfers.map((transfer, index) => {
                const payment = transferPayment(payments, transfer);
                const isMine = transfer.from_user_id === user?.id;
                const fromMember = details.members.find(
                  (member) => member.user_id === transfer.from_user_id,
                );
                const isLocalTransfer =
                  user?.id === details.bill.created_by &&
                  (fromMember?.role === "guest" ||
                    details.members.find((member) => member.user_id === transfer.to_user_id)?.role ===
                      "guest");
                const transferKey = `${transfer.from_user_id}-${transfer.to_user_id}`;

                return (
                  <li
                    key={`${transfer.from_user_id}-${transfer.to_user_id}-${index}`}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                    style={{ background: "var(--paper-shade)" }}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar user={personUser(transfer.from_user_id)} />
                      <span className="min-w-0">
                        <strong className="block truncate" style={{ fontSize: "13px" }}>
                          {personName(transfer.from_user_id)}
                        </strong>
                        <small className="tp-soft block" style={{ fontSize: "11px" }}>
                          {t("summary.transferPrompt")} {personName(transfer.to_user_id)}
                        </small>
                      </span>
                    </span>
                    {payment?.status === "confirmed" ? (
                      <span
                        className="inline-flex items-center gap-1 font-bold"
                        style={{ fontSize: "11px" }}
                      >
                        <CheckCircle2 size={12} />
                        {t("summary.paidBadge")}
                      </span>
                    ) : viewOnly ? (
                      <span className="font-bold" style={{ fontSize: "13px" }}>
                        {money(transfer.amount)}
                      </span>
                    ) : isLocalTransfer ? (
                      <button
                        type="button"
                        className="tp-btn cursor-pointer"
                        disabled={confirmingTransfer === transferKey}
                        onClick={() => setTransferToConfirm(transfer)}
                        style={{
                          minHeight: "36px",
                          padding: "0 12px",
                          fontSize: "12px",
                        }}
                      >
                        {confirmingTransfer === transferKey
                          ? t("common.saving")
                          : t("summary.markPaid")}
                      </button>
                    ) : isMine ? (
                      <Link
                        className="tp-btn inline-flex no-underline"
                        href={paymentHref(billId, transfer, payment)}
                        style={{
                          minHeight: "36px",
                          padding: "0 12px",
                          fontSize: "12px",
                          gap: "4px",
                        }}
                      >
                        {payment ? t("summary.confirmPayment") : money(transfer.amount)}
                        <ArrowRight size={14} />
                      </Link>
                    ) : payment ? (
                      <span className="tp-faded font-bold" style={{ fontSize: "11px" }}>
                        {t("paid.waitingPayerConfirm")}
                      </span>
                    ) : (
                      <span className="font-bold" style={{ fontSize: "13px" }}>
                        {money(transfer.amount)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2">
        <button
          type="button"
          className="tp-btn"
          onClick={() => setShareOpen(true)}
          style={{
            width: "100%",
            minHeight: "48px",
            justifyContent: "center",
            fontSize: "14px",
            gap: "8px",
          }}
        >
          <Share2 size={16} />
          {t("summary.shareBill")}
        </button>
      </div>

      {receiptLightbox && details.bill.receipt_image_url && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4"
          onClick={() => setReceiptLightbox(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t("summary.viewReceipt")}
        >
          <button
            type="button"
            className="tp-btn tp-btn-paper absolute right-4 top-4 cursor-pointer"
            onClick={() => setReceiptLightbox(false)}
            aria-label={t("common.close")}
            style={{
              minHeight: "40px",
              minWidth: "40px",
              padding: 0,
              justifyContent: "center",
              border: "2px solid var(--ink)",
              boxShadow: "none",
            }}
          >
            <X size={18} />
          </button>
          <img
            src={details.bill.receipt_image_url}
            alt="Receipt"
            className="max-h-[85vh] max-w-full border-2 border-[var(--ink)] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {transferToConfirm && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-black/45 px-4 pb-5"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md" style={{ ...panelStyle, padding: "18px 16px" }}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="label tp-faded mb-1" style={{ fontSize: "11px", margin: 0 }}>
                  {t("summary.confirmPayment")}
                </p>
                <h2 className="m-0" style={{ fontSize: "18px" }}>
                  {t("summary.markPaid")}?
                </h2>
              </div>
              <button
                type="button"
                className="tp-btn tp-btn-paper cursor-pointer"
                aria-label={t("common.close")}
                onClick={() => setTransferToConfirm(null)}
                style={{
                  minHeight: "36px",
                  minWidth: "36px",
                  padding: 0,
                  justifyContent: "center",
                  border: "2px solid var(--ink)",
                  boxShadow: "none",
                }}
              >
                <X size={18} />
              </button>
            </div>
            <div className="mb-4 px-3 py-3" style={{ background: "var(--paper-shade)" }}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="tp-soft" style={{ fontSize: "13px" }}>
                  {t("paid.amountToPay")}
                </span>
                <strong style={{ fontSize: "22px", color: "var(--accent)" }}>
                  {money(transferToConfirm.amount)}
                </strong>
              </div>
              <div className="grid gap-1" style={{ fontSize: "13px" }}>
                <div className="flex justify-between gap-3">
                  <span className="tp-soft">{t("paid.transferTo")}</span>
                  <strong>{personName(transferToConfirm.from_user_id)}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="tp-soft">→</span>
                  <strong>{personName(transferToConfirm.to_user_id)}</strong>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="tp-btn tp-btn-paper cursor-pointer"
                disabled={Boolean(confirmingTransfer)}
                onClick={() => setTransferToConfirm(null)}
                style={{
                  minHeight: "44px",
                  justifyContent: "center",
                  border: "2px solid var(--ink)",
                  boxShadow: "none",
                }}
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="tp-btn cursor-pointer"
                disabled={Boolean(confirmingTransfer)}
                onClick={() => void confirmLocalTransfer(transferToConfirm)}
                style={{ minHeight: "44px", justifyContent: "center" }}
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
        discount={discount}
        total={total}
      />
    </div>
  );
}

export default function SummaryPage() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
      </div>
    );
  }
  return <SummaryContent publicView={!user} />;
}
