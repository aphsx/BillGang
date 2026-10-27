import type { Payment, Transfer } from "@/lib/types";

/** Plain paper panel styling — used for breakdown and transfer panels */
export const panelStyle = {
  background: "var(--paper)",
  color: "var(--ink)",
  border: "none",
  padding: "14px",
  boxShadow: "4px 5px 0 rgba(35, 33, 30, 0.12)",
} as const;

/** Find payment record matching a debt transfer */
export function transferPayment(payments: Payment[], transfer: Transfer): Payment | undefined {
  return payments.find(
    (payment) =>
      payment.from_user_id === transfer.from_user_id &&
      payment.to_user_id === transfer.to_user_id &&
      payment.amount + 0.01 >= transfer.amount,
  );
}

/** Construct navigation URL to payment settlement page */
export function paymentHref(billId: string, transfer: Transfer, payment?: Payment): string {
  const query = new URLSearchParams({
    from: transfer.from_user_id,
    to: transfer.to_user_id,
    amount: transfer.amount.toFixed(2),
  });
  if (payment) query.set("paymentId", payment.id);
  return `/bills/${billId}/paid?${query.toString()}`;
}
