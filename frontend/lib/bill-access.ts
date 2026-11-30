import { api } from "@/lib/api";
import type { BillDetails } from "@/lib/types";

function isAccessError(err: unknown) {
  if (!(err instanceof Error)) return false;
  return err.message === "Forbidden" || err.message === "Unauthorized" || /\(401\)|\(403\)/.test(err.message);
}

/**
 * Load a bill for collaborative pages (items/assign).
 * If the current session is not a member yet, join via the shared bill link.
 */
export async function openBillAsMember(billId: string): Promise<BillDetails> {
  try {
    return await api.bill(billId);
  } catch (err) {
    if (!isAccessError(err)) throw err;
    return api.joinBill(billId);
  }
}
