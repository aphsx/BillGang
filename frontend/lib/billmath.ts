export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Thai-style bill math: service on items, then VAT on (items + service). */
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
