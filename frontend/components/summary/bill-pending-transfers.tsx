"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { money } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { BillDetails, DebtSummary, Payment, Transfer, User } from "@/lib/types";
import { Avatar } from "@/components/ui";
import { paymentHref, transferPayment } from "./constants";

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
    <section className="mb-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 border-b border-slate-100 pb-3">
        <h2 className="m-0 text-sm font-semibold text-slate-900">
          {t("summary.pendingPayments")}
        </h2>
        <div className="mt-0.5 text-xs text-slate-500">{t("paid.title")}</div>
      </div>

      {debts.transfers.length === 0 ? (
        <p className="m-0 rounded-xl bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-700">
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
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/75 px-3 py-2.5"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar size="small" user={getPersonUser(transfer.from_user_id)} />
                  <span className="min-w-0">
                    <strong className="block truncate text-sm font-semibold text-slate-900">
                      {getPersonName(transfer.from_user_id)}
                    </strong>
                    <small className="block truncate text-xs text-slate-500">
                      {t("summary.transferPrompt")} {getPersonName(transfer.to_user_id)}
                    </small>
                  </span>
                </span>
                {payment?.status === "confirmed" ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 size={13} />
                    {t("summary.paidBadge")}
                  </span>
                ) : viewOnly ? (
                  <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                    {money(transfer.amount)}
                  </span>
                ) : isLocalTransfer ? (
                  <button
                    type="button"
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                    disabled={confirmingTransfer === transferKey}
                    onClick={() => onSelectTransferToConfirm(transfer)}
                  >
                    {confirmingTransfer === transferKey
                      ? t("common.saving")
                      : `${t("summary.markPaid")} · ${money(transfer.amount)}`}
                  </button>
                ) : isMine ? (
                  <Link
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white no-underline transition-colors hover:bg-blue-700"
                    href={paymentHref(billId, transfer, payment)}
                  >
                    <span>
                      {payment ? t("summary.confirmPayment") : money(transfer.amount)}
                    </span>
                    <ArrowRight size={14} />
                  </Link>
                ) : payment ? (
                  <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                    {t("paid.waitingPayerConfirm")}
                  </span>
                ) : (
                  <span className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                    {money(transfer.amount)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
