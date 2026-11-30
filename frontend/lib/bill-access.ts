import { api } from "@/lib/api";
import type { BillDetails } from "@/lib/types";

/**
 * Load a bill for the current session.
 * Only existing members (creator + manually added guests) can open it —
 * visitors are not auto-joined anymore.
 */
export async function openBillAsMember(billId: string): Promise<BillDetails> {
  return api.bill(billId);
}
