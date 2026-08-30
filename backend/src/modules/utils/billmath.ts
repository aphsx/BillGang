export const round2 = (n: number) => Math.round(n * 100) / 100;

/** Thai-style bill math: service on items, then VAT on (items + service). */
export function taxMultiplier(vatPct: number, servicePct: number) {
  return (1 + servicePct / 100) * (1 + vatPct / 100);
}

export function billLineTotals(subtotal: number, vatPct: number, servicePct: number) {
  const service = subtotal * (servicePct / 100);
  const vat = (subtotal + service) * (vatPct / 100);
  return {
    subtotal: round2(subtotal),
    service: round2(service),
    vat: round2(vat),
    total: round2(subtotal + service + vat),
  };
}

export type SplitItem = {
  unit_price: number;
  quantity: number;
  assignees: (string | { user_id: string; assigned_quantity?: number | null })[];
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
      (assignee) => typeof assignee !== "string" && assignee.assigned_quantity !== null && assignee.assigned_quantity !== undefined,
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
) {
  const multiplier = taxMultiplier(vatPct, servicePct);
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
