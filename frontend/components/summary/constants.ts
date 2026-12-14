import type { Payment, Transfer } from "@/lib/types";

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
