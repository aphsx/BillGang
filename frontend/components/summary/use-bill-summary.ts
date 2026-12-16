"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { clearPersistJob, getPersistJob, type PersistJob } from "@/lib/bill-persist";
import { allItemsAssigned } from "@/lib/billmath";
import type { BillDetails, DebtSummary, Payment, Transfer, User } from "@/lib/types";

interface UseBillSummaryOptions {
  billId: string;
  publicView: boolean;
  authUser: User | null;
}

export function useBillSummary({ billId, publicView, authUser }: UseBillSummaryOptions) {
  const [forcedViewOnly, setForcedViewOnly] = useState(false);
  const viewOnly = publicView || forcedViewOnly;
  const user = viewOnly ? null : authUser;

  const [details, setDetails] = useState<BillDetails | null>(null);
  const [debts, setDebts] = useState<DebtSummary | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [markingPaid, setMarkingPaid] = useState(false);
  const [joining, setJoining] = useState(false);
  const [confirmingTransfer, setConfirmingTransfer] = useState("");
  const [transferToConfirm, setTransferToConfirm] = useState<Transfer | null>(null);
  const [autoSettleAttempted, setAutoSettleAttempted] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [expandedPersons, setExpandedPersons] = useState<Record<string, boolean>>({});
  const [receiptLightbox, setReceiptLightbox] = useState(false);
  const [persistJob, setPersistJobState] = useState<PersistJob | null>(() =>
    getPersistJob(billId),
  );

  const togglePerson = useCallback((id: string) => {
    setExpandedPersons((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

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
  }, [billId, publicView, forcedViewOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  // Background assign/items save: refresh when the job finishes.
  useEffect(() => {
    const sync = () => setPersistJobState(getPersistJob(billId));
    sync();

    const onPersist = (event: Event) => {
      const detail = (event as CustomEvent<{ billId: string }>).detail;
      if (detail?.billId === billId) sync();
    };
    window.addEventListener("billgang:persist", onPersist);

    const interval = window.setInterval(sync, 500);
    return () => {
      window.removeEventListener("billgang:persist", onPersist);
      window.clearInterval(interval);
    };
  }, [billId]);

  useEffect(() => {
    if (!persistJob) return;
    if (persistJob.status === "done") {
      clearPersistJob(billId);
      setPersistJobState(null);
      void load();
      return;
    }
    if (persistJob.status === "error") {
      setError(persistJob.error || "Could not save changes");
    }
  }, [billId, load, persistJob]);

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

  // Auto-settle single-member bills where all items are assigned
  useEffect(() => {
    if (
      viewOnly ||
      persistJob?.status === "saving" ||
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
  }, [autoSettleAttempted, debts, details, markBillPaid, persistJob, viewOnly]);

  const confirmLocalTransfer = useCallback(
    async (transfer: Transfer) => {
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
    },
    [billId, load],
  );

  const joinBill = useCallback(async () => {
    setJoining(true);
    setError("");
    try {
      const nextDetails = await api.joinBill(billId);
      setDetails(nextDetails);
      const [debt, paymentResult] = await Promise.all([
        api.debts(billId),
        api.payments(billId),
      ]);
      setDebts(debt);
      setPayments(paymentResult.payments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join bill");
    } finally {
      setJoining(false);
    }
  }, [billId]);

  return {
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
    persistSaving: persistJob?.status === "saving",
    load,
    markBillPaid,
    joinBill,
    confirmLocalTransfer,
  };
}
