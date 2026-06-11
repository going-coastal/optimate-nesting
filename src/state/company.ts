import { useCallback, useEffect, useState } from 'react';
import { buildQuoteDocument } from '@/modules/quote';
import { DEFAULT_COMPANY_PROFILE } from '@/types/quote';
import type { CompanyProfile, QuoteDocument } from '@/types/quote';

const STORAGE_KEY = 'stonenest_company_profile';

function readProfile(): CompanyProfile {
  if (typeof window === 'undefined') return DEFAULT_COMPANY_PROFILE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COMPANY_PROFILE;
    const parsed = JSON.parse(raw) as Partial<CompanyProfile>;
    return { ...DEFAULT_COMPANY_PROFILE, ...parsed };
  } catch {
    return DEFAULT_COMPANY_PROFILE;
  }
}

export function useCompanyProfile() {
  const [profile, setProfile] = useState<CompanyProfile>(readProfile);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setProfile(readProfile());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const saveProfile = useCallback((next: CompanyProfile) => {
    setProfile(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // localStorage may be unavailable (private mode); keep in-memory value.
    }
  }, []);

  return { profile, saveProfile };
}

export interface ProjectQuoteParams {
  projectId: string;
  clientName: string;
  projectName: string;
  roomLocation?: string | null;
  stoneName?: string | null;
  sellingPrice: number;
  materialCost: number;
  labourCost: number;
  edgeCost: number;
}

function generateQuoteNumber(projectId: string, issueDate: Date): string {
  const y = issueDate.getFullYear();
  const m = String(issueDate.getMonth() + 1).padStart(2, '0');
  const d = String(issueDate.getDate()).padStart(2, '0');
  const suffix = projectId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'QUOTE';
  return `Q-${y}${m}${d}-${suffix}`;
}

export function useProjectQuote(params: ProjectQuoteParams | null): QuoteDocument | null {
  const { profile } = useCompanyProfile();
  if (!params) return null;

  const issueDate = new Date();
  return buildQuoteDocument({
    company: profile,
    quoteNumber: generateQuoteNumber(params.projectId, issueDate),
    issueDateIso: issueDate.toISOString(),
    clientName: params.clientName,
    projectName: params.projectName,
    roomLocation: params.roomLocation ?? null,
    stoneName: params.stoneName ?? null,
    sellingPrice: params.sellingPrice,
    materialCost: params.materialCost,
    labourCost: params.labourCost,
    edgeCost: params.edgeCost,
  });
}
