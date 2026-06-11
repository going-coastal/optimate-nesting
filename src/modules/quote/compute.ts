import type {
  QuoteDocument,
  QuoteDocumentInput,
  QuoteLineItem,
} from '@/types/quote';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString();
}

/**
 * Builds a client-facing quote document. The internal selling-price split keeps
 * the fabrication margin hidden inside the supply line; cost, waste, and margin
 * are never exposed on the document.
 */
export function buildQuoteDocument(input: QuoteDocumentInput): QuoteDocument {
  const labour = Math.max(0, input.labourCost);
  const edge = Math.max(0, input.edgeCost);
  const selling = Math.max(0, input.sellingPrice);

  const supply = round2(Math.max(0, selling - labour - edge));

  const lineItems: QuoteLineItem[] = [];
  const stone = input.stoneName?.trim();
  lineItems.push({
    description: stone
      ? `Supply & fabrication of ${stone}`
      : 'Supply & fabrication of stone',
    amount: supply,
  });
  if (edge > 0) {
    lineItems.push({ description: 'Edge profiling', amount: round2(edge) });
  }
  if (labour > 0) {
    lineItems.push({ description: 'Labour & installation', amount: round2(labour) });
  }

  const subtotal = round2(lineItems.reduce((sum, item) => sum + item.amount, 0));
  const vatRatePct = Math.max(0, input.company.vatRatePct);
  const vatAmount = round2(subtotal * (vatRatePct / 100));
  const total = round2(subtotal + vatAmount);

  return {
    company: input.company,
    quoteNumber: input.quoteNumber,
    issueDateIso: input.issueDateIso,
    validUntilIso: addDaysIso(input.issueDateIso, input.company.validityDays),
    clientName: input.clientName,
    projectName: input.projectName,
    roomLocation: input.roomLocation ?? null,
    lineItems,
    subtotal,
    vatRatePct,
    vatAmount,
    total,
    currency: input.company.currency,
  };
}
