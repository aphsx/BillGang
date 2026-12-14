"use client";

import { CheckCircle2, ChevronDown } from "lucide-react";
import { money } from "@/lib/api";
import { personAssignedDetails } from "@/lib/billmath";
import { useI18n } from "@/lib/i18n";
import type { BillDetails, DebtSummary, Payment, User } from "@/lib/types";
import { Avatar, personName } from "@/components/ui";
import { transferPayment } from "./constants";

interface BillPersonBreakdownProps {
  details: BillDetails;
  debts: DebtSummary;
  payments: Payment[];
  payerId: string;
  payerDisplayName: string;
  canMarkBillPaid: boolean;
  markingPaid: boolean;
  onMarkBillPaid: () => void;
  expandedPersons: Record<string, boolean>;
  onTogglePerson: (id: string) => void;
  getPersonUser: (id: string) => User | undefined;
  getPersonName: (id: string) => string;
}

export function BillPersonBreakdown({
  details,
  debts,
  payments,
  payerId,
  payerDisplayName,
  canMarkBillPaid,
  markingPaid,
  onMarkBillPaid,
  expandedPersons,
  onTogglePerson,
  getPersonUser,
  getPersonName,
}: BillPersonBreakdownProps) {
  const { t } = useI18n();

  return (
    <section className="mb-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="m-0 text-sm font-semibold text-slate-900">
            {t("summary.breakdownByPerson")}
          </h2>
          <div className="mt-0.5 text-xs text-slate-500">
            {debts.per_person.length} {t("common.members")}
          </div>
        </div>
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
          {t("summary.payer")}: {payerDisplayName}
        </span>
      </div>

      {canMarkBillPaid && (
        <button
          type="button"
          className="mb-3 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          disabled={markingPaid}
          onClick={onMarkBillPaid}
        >
          <CheckCircle2 size={15} />
          <span>{markingPaid ? t("summary.markingPaid") : t("summary.markPaid")}</span>
        </button>
      )}

      <ul className="m-0 grid list-none gap-2 p-0">
        {debts.per_person.map((person) => {
          const transfer = debts.transfers.find((tr) => tr.from_user_id === person.user_id);
          const payment = transfer ? transferPayment(payments, transfer) : undefined;
          const isPayer = person.user_id === payerId;
          const status =
            isPayer || payment?.status === "confirmed"
              ? "Paid"
              : payment
                ? "Payment pending"
                : "Pending";
          const items = personAssignedDetails(details, person.user_id);
          const isExpanded = Boolean(expandedPersons[person.user_id]);

          return (
            <li
              key={person.user_id}
              className="rounded-xl border border-slate-100 bg-slate-50/75 px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar size="small" user={person.user || getPersonUser(person.user_id)} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="truncate text-sm font-semibold text-slate-900">
                        {personName(person.user, getPersonName(person.user_id))}
                      </strong>
                      {isPayer && (
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                          {t("summary.payer")}
                        </span>
                      )}
                    </div>
                    {items.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => onTogglePerson(person.user_id)}
                        className="mt-0.5 inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs text-slate-500 hover:text-slate-700"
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
                      <span className="text-xs text-slate-400">{t("items.noItemsYet")}</span>
                    )}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-bold tabular-nums text-slate-900">
                    {money(person.owed)}
                  </div>
                  <span
                    className={`inline-block text-[11px] font-medium ${
                      status === "Paid"
                        ? "text-emerald-600"
                        : status === "Payment pending"
                          ? "text-amber-600"
                          : "text-slate-500"
                    }`}
                  >
                    {status === "Paid"
                      ? t("summary.paidBadge")
                      : status === "Payment pending"
                        ? t("paid.waitingPayerConfirm")
                        : t("summary.unpaidBadge")}
                  </span>
                </div>
              </div>

              {isExpanded && items.length > 0 && (
                <ul className="m-0 mt-2.5 grid list-none gap-1 border-t border-slate-200/70 p-0 pt-2 text-xs">
                  {items.map((item, idx) => (
                    <li
                      key={`${item.id}-${idx}`}
                      className="flex items-center justify-between gap-2 text-slate-600"
                    >
                      <span className="min-w-0 truncate">
                        {item.name}{" "}
                        <span className="text-slate-400">×{Number(item.quantity.toFixed(2))}</span>
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-900">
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
    </section>
  );
}
