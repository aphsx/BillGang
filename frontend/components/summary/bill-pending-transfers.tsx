"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { BillDetails, DebtSummary, Payment, Transfer, User } from "@/lib/types";
import { Avatar } from "@/components/ui";
import { panelStyle, paymentHref, transferPayment } from "./constants";

interface BillPendingTransfersProps {
  billId: string;
  details: BillDetails;
  debts: DebtSummary;
  payments: Payment[];
  user: User | null;
  viewOnly: boolean;
  markingPaid: boolean;
  confirmingTransfer: string;
  onSelectTransferToConfirm: (transfer: Transfer) => void;
  getPersonName: (id: string) => string;
  getPersonUser: (id: string) => User | undefined;
}

export function BillPendingTransfers({
  billId,
  details,
  debts,
  payments,
  user,
  viewOnly,
  markingPaid,
  confirmingTransfer,
  onSelectTransferToConfirm,
  getPersonName,
  getPersonUser,
}: BillPendingTransfersProps) {
  const { t } = useI18n();

  return (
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
                  <Avatar user={getPersonUser(transfer.from_user_id)} />
                  <span className="min-w-0">
                    <strong className="block truncate" style={{ fontSize: "13px" }}>
                      {getPersonName(transfer.from_user_id)}
                    </strong>
                    <small className="tp-soft block" style={{ fontSize: "11px" }}>
                      {t("summary.transferPrompt")} {getPersonName(transfer.to_user_id)}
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
                    onClick={() => onSelectTransferToConfirm(transfer)}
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
  );
}
