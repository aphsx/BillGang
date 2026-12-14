export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Thai-style bill math: service on items, then VAT on (items + service). */
export type BillMathOptions = {
  receiptTotal?: number;
  itemSubtotal?: number;
  chargesIncluded?: boolean;
};

export function taxMultiplier(vatPct: number, servicePct: number, chargesIncluded = false) {
  if (chargesIncluded) return 1;
  return (1 + servicePct / 100) * (1 + vatPct / 100);
}

export function billLineTotals(
  subtotal: number,
  vatPct: number,
  servicePct: number,
  options: BillMathOptions = {},
) {
  if (options.chargesIncluded) {
    const vat = vatPct > 0 ? subtotal - subtotal / (1 + vatPct / 100) : 0;
    return {
      subtotal: round2(subtotal),
      service: 0,
      vat: round2(vat),
      total: round2(options.receiptTotal ?? subtotal),
    };
  }

  const expectedService = subtotal * (servicePct / 100);
  const expectedVat = (subtotal + expectedService) * (vatPct / 100);
  const expectedCharges = expectedService + expectedVat;
  const receiptTotal = options.receiptTotal;
  if (receiptTotal !== undefined && Math.abs(receiptTotal - (subtotal + expectedCharges)) > 0.005) {
    const actualCharges = Math.max(0, receiptTotal - subtotal);
    const serviceShare = expectedCharges > 0 ? expectedService / expectedCharges : 0;
    const service = actualCharges * serviceShare;
    const vat = actualCharges - service;
    return {
      subtotal: round2(subtotal),
      service: round2(service),
      vat: round2(vat),
      total: round2(receiptTotal),
    };
  }

  return {
    subtotal: round2(subtotal),
    service: round2(expectedService),
    vat: round2(expectedVat),
    total: round2(receiptTotal ?? subtotal + expectedService + expectedVat),
  };
}

export type SplitAssignee = string | { user_id: string; assigned_quantity?: number | null };

export type SplitItem = {
  unit_price: number;
  quantity: number;
  assignees: SplitAssignee[];
};

export function computeExplicitItemShares(item: SplitItem) {
  const quantities: Record<string, number> = {};
  for (const assignee of item.assignees) {
    if (typeof assignee === "string") continue;
    quantities[assignee.user_id] = assignee.assigned_quantity ?? 0;
  }

  const totalAssigned = Object.values(quantities).reduce((sum, quantity) => sum + quantity, 0);
  const scale = totalAssigned > item.quantity ? item.quantity / totalAssigned : 1;
  return Object.fromEntries(
    Object.entries(quantities).map(([userId, quantity]) => [
      userId,
      item.unit_price * quantity * scale,
    ]),
  );
}

export function computePersonSubtotals(memberIds: string[], items: SplitItem[]) {
  const subtotal: Record<string, number> = {};
  for (const id of memberIds) subtotal[id] = 0;

  for (const item of items) {
    if (item.assignees.length === 0) continue;
    const hasExplicitQuantities = item.assignees.some(
      (assignee) =>
        typeof assignee !== "string" &&
        assignee.assigned_quantity !== null &&
        assignee.assigned_quantity !== undefined,
    );
    if (hasExplicitQuantities) {
      for (const [userId, share] of Object.entries(computeExplicitItemShares(item))) {
        subtotal[userId] = (subtotal[userId] ?? 0) + share;
      }
      continue;
    }
    const share = (item.unit_price * item.quantity) / item.assignees.length;
    for (const assignee of item.assignees) {
      const userId = typeof assignee === "string" ? assignee : assignee.user_id;
      subtotal[userId] = (subtotal[userId] ?? 0) + share;
    }
  }

  return subtotal;
}

export function computeOwedAndBalances(
  subtotal: Record<string, number>,
  vatPct: number,
  servicePct: number,
  payerId: string,
  options: BillMathOptions = {},
) {
  const receiptMultiplier =
    options.receiptTotal !== undefined &&
    options.itemSubtotal !== undefined &&
    options.itemSubtotal > 0
      ? options.receiptTotal / options.itemSubtotal
      : undefined;
  const multiplier =
    receiptMultiplier ?? taxMultiplier(vatPct, servicePct, options.chargesIncluded);
  const owed: Record<string, number> = {};
  let totalOwed = 0;

  for (const [userId, amt] of Object.entries(subtotal)) {
    const final = amt * multiplier;
    owed[userId] = final;
    totalOwed += final;
  }

  const balances: Record<string, number> = {};
  for (const userId of Object.keys(owed)) {
    balances[userId] = -owed[userId];
  }
  balances[payerId] = (balances[payerId] ?? 0) + totalOwed;

  return { owed, balances, totalOwed };
}

/** Divide an integer quantity equally across members with leftover 1s distributed to first members */
export function splitEqually(quantity: number, userIds: string[]): Record<string, number> {
  if (userIds.length === 0) return {};
  const base = Math.floor(quantity / userIds.length);
  const remainder = quantity % userIds.length;
  return Object.fromEntries(
    userIds.map((userId, index) => [userId, base + (index < remainder ? 1 : 0)]),
  );
}

export interface ItemWithAssigns {
  id?: string;
  name?: string;
  quantity: number;
  unit_price: number;
  item_assigns?: {
    user_id: string;
    assigned_quantity?: number | null;
  }[];
}

/** Calculate the user-by-user quantity allocation for a bill item */
export function itemAllocation(item: ItemWithAssigns, userIds: string[]): Record<string, number> {
  const assignments = item.item_assigns || [];
  const hasExplicitQuantities = assignments.some(
    (assign) => assign.assigned_quantity !== null && assign.assigned_quantity !== undefined,
  );
  if (hasExplicitQuantities) {
    return Object.fromEntries(
      userIds.map((userId) => [
        userId,
        assignments.find((assign) => assign.user_id === userId)?.assigned_quantity || 0,
      ]),
    );
  }
  const assignedIds = [...new Set(assignments.map((assign) => assign.user_id))];
  return assignedIds.length > 0 ? splitEqually(item.quantity, assignedIds) : {};
}

/** Get total assigned quantity for an item */
export function assignedQuantity(item: {
  quantity: number;
  item_assigns?: { assigned_quantity?: number | null }[];
}): number {
  const assignments = item.item_assigns || [];
  if (assignments.length === 0) return 0;
  const hasExplicitQuantities = assignments.some(
    (assign) => assign.assigned_quantity !== null && assign.assigned_quantity !== undefined,
  );
  if (!hasExplicitQuantities) return item.quantity;
  return assignments.reduce((sum, assign) => sum + (assign.assigned_quantity || 0), 0);
}

/** Returns true if all items in the bill are fully assigned */
export function allItemsAssigned(details: {
  items: { quantity: number; item_assigns?: { assigned_quantity?: number | null }[] }[];
}): boolean {
  return details.items.length > 0 && details.items.every((item) => assignedQuantity(item) >= item.quantity);
}

export interface AssignedItemBreakdown {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

/** Compute the list of assigned items and their proportional prices for a specific person */
export function personAssignedDetails(
  details: {
    items: {
      id: string;
      name: string;
      quantity: number;
      unit_price: number;
      item_assigns?: { user_id: string; assigned_quantity?: number | null }[];
    }[];
    assigns?: { user_id: string; bill_item_id?: string; item_id?: string }[];
  },
  userId: string,
): AssignedItemBreakdown[] {
  return details.items.flatMap((item) => {
    const assignment = item.item_assigns?.find((assign) => assign.user_id === userId);
    const legacyAssigned = details.assigns?.some(
      (assign) => assign.user_id === userId && (assign.bill_item_id || assign.item_id) === item.id,
    );
    if (!assignment && !legacyAssigned) return [];
    const explicitTotal = (item.item_assigns || []).reduce(
      (sum, a) => sum + (a.assigned_quantity ?? 0),
      0,
    );
    const scale =
      assignment?.assigned_quantity !== null &&
      assignment?.assigned_quantity !== undefined &&
      explicitTotal > item.quantity
        ? item.quantity / explicitTotal
        : 1;
    const qty =
      assignment?.assigned_quantity !== null && assignment?.assigned_quantity !== undefined
        ? assignment.assigned_quantity * scale
        : item.item_assigns && item.item_assigns.length > 0
          ? item.quantity / item.item_assigns.length
          : item.quantity;
    return [
      {
        id: item.id,
        name: item.name,
        quantity: qty,
        price: qty * item.unit_price,
      },
    ];
  });
}
