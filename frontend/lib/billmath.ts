export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** Thai-style bill math: service on items, then VAT on (items + service). */
export type BillMathOptions = {
  receiptTotal?: number;
  chargesIncluded?: boolean;
};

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
