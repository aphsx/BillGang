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
  assignees: string[];
};

export function computePersonSubtotals(memberIds: string[], items: SplitItem[]) {
  const subtotal: Record<string, number> = {};
  for (const id of memberIds) subtotal[id] = 0;

  for (const item of items) {
    if (item.assignees.length === 0) continue;
    const share = (item.unit_price * item.quantity) / item.assignees.length;
    for (const userId of item.assignees) {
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
