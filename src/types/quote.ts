// Dependency-free quoting types.
// A client-facing quote intentionally excludes internal cost, waste, and margin.

export interface CompanyProfile {
  name: string;
  addressLines: string[];
  phone: string;
  email: string;
  website: string;
  registrationNumber: string;
  vatNumber: string;
  logoDataUrl: string | null;
  currency: string;
  vatRatePct: number;
  validityDays: number;
  terms: string;
  bankDetails: string;
}

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  name: 'Your Company Name',
  addressLines: [],
  phone: '',
  email: '',
  website: '',
  registrationNumber: '',
  vatNumber: '',
  logoDataUrl: null,
  currency: 'ZAR',
  vatRatePct: 15,
  validityDays: 30,
  terms:
    'Quotation valid for the period stated above. Prices are subject to final site measurement. ' +
    'A 50% deposit is required to confirm the order, with the balance due on completion.',
  bankDetails: '',
};

export interface QuoteLineItem {
  description: string;
  amount: number;
}

export interface QuoteDocumentInput {
  company: CompanyProfile;
  quoteNumber: string;
  issueDateIso: string;
  clientName: string;
  projectName: string;
  roomLocation?: string | null;
  stoneName?: string | null;
  /** Final quoted price (excluding VAT). */
  sellingPrice: number;
  /** Internal cost components, used only to split the quote into client-friendly lines. */
  materialCost: number;
  labourCost: number;
  edgeCost: number;
}

export interface QuoteDocument {
  company: CompanyProfile;
  quoteNumber: string;
  issueDateIso: string;
  validUntilIso: string;
  clientName: string;
  projectName: string;
  roomLocation: string | null;
  lineItems: QuoteLineItem[];
  subtotal: number;
  vatRatePct: number;
  vatAmount: number;
  total: number;
  currency: string;
}
