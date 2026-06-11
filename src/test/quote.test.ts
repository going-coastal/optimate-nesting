import { describe, it, expect } from 'vitest';
import { buildQuoteDocument } from '@/modules/quote/index';
import { DEFAULT_COMPANY_PROFILE } from '@/types/quote';
import type { QuoteDocumentInput } from '@/types/quote';

const baseInput: QuoteDocumentInput = {
  company: { ...DEFAULT_COMPANY_PROFILE, vatRatePct: 15, validityDays: 30, currency: 'ZAR' },
  quoteNumber: 'Q-20260611-ABC123',
  issueDateIso: '2026-06-11T00:00:00.000Z',
  clientName: 'Acme Kitchens',
  projectName: 'Main Kitchen',
  roomLocation: 'Kitchen',
  stoneName: 'Carrara',
  sellingPrice: 10000,
  materialCost: 5000,
  labourCost: 1500,
  edgeCost: 500,
};

describe('quote module', () => {
  it('splits the selling price into client-facing line items summing to the subtotal', () => {
    const doc = buildQuoteDocument(baseInput);
    const sum = doc.lineItems.reduce((s, i) => s + i.amount, 0);
    expect(doc.subtotal).toBeCloseTo(sum, 2);
    expect(doc.subtotal).toBeCloseTo(10000, 2);
  });

  it('keeps the fabrication margin hidden inside the supply line', () => {
    const doc = buildQuoteDocument(baseInput);
    const supply = doc.lineItems[0];
    expect(supply.description).toContain('Carrara');
    // supply = selling - labour - edge = 10000 - 1500 - 500
    expect(supply.amount).toBeCloseTo(8000, 2);
  });

  it('computes VAT and total', () => {
    const doc = buildQuoteDocument(baseInput);
    expect(doc.vatAmount).toBeCloseTo(1500, 2);
    expect(doc.total).toBeCloseTo(11500, 2);
  });

  it('omits VAT line when rate is zero', () => {
    const doc = buildQuoteDocument({
      ...baseInput,
      company: { ...baseInput.company, vatRatePct: 0 },
    });
    expect(doc.vatAmount).toBe(0);
    expect(doc.total).toBeCloseTo(doc.subtotal, 2);
  });

  it('computes valid-until from issue date + validity days', () => {
    const doc = buildQuoteDocument(baseInput);
    expect(doc.validUntilIso.slice(0, 10)).toBe('2026-07-11');
  });

  it('drops zero labour and edge line items', () => {
    const doc = buildQuoteDocument({ ...baseInput, labourCost: 0, edgeCost: 0 });
    expect(doc.lineItems).toHaveLength(1);
    expect(doc.lineItems[0].amount).toBeCloseTo(10000, 2);
  });
});
