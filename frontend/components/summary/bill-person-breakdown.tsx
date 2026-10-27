"use client";

import { CheckCircle2, ChevronDown } from "lucide-react";
import { money } from "@/lib/api";
import { personAssignedDetails } from "@/lib/billmath";
import { useI18n } from "@/lib/i18n";
import type { BillDetails, DebtSummary, Payment, User } from "@/lib/types";
import { Avatar } from "@/components/ui";
import { panelStyle, transferPayment } from "./constants";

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
    <div className="mb-3" style={panelStyle}>
      <div
        className="mb-3 flex flex-wrap items-start justify-between gap-2 pb-3"
        style={{ borderBottom: "1px dashed var(--rule)" }}
      >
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
            {t("summary.payer")}: {payerDisplayName}
          </span>
        </div>
      </div>

      {canMarkBillPaid && (
        <button
          type="button"
          className="tp-btn mb-3 w-full cursor-pointer"
          disabled={markingPaid}
          onClick={onMarkBillPaid}
          style={{ minHeight: "40px", justifyContent: "center", fontSize: "13px" }}
        >
          <CheckCircle2 size={16} />
          {markingPaid ? t("summary.markingPaid") : t("summary.markPaid")}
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
              className="px-3 py-2.5"
              style={{ background: "var(--paper-shade)" }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar size="normal" user={person.user || getPersonUser(person.user_id)} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="truncate" style={{ fontSize: "14px" }}>
                        {person.user?.display_name ||
                          person.user?.email ||
                          getPersonName(person.user_id)}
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
                        onClick={() => onTogglePerson(person.user_id)}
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
  );
}
