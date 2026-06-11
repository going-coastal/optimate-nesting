import type { OffcutInput, OffcutMatch, OffcutMatchResult, PricingPartInput } from '@/types/pricing';

function computePartAreaMm2(part: PricingPartInput): number {
  const w = Number(part.width_mm) || 0;
  const h = Number(part.length_mm) || 0;
  if (part.shape_type === 'circle') {
    const data = part.shape_data as { radius?: number } | undefined;
    const r = data?.radius ?? w / 2;
    return Math.PI * r * r;
  }
  return w * h;
}

function fits(
  part: PricingPartInput,
  offcut: OffcutInput,
  kerfMm: number,
  rotated: boolean
): boolean {
  const pw = Number(part.width_mm) + kerfMm;
  const ph = Number(part.length_mm) + kerfMm;
  const ow = offcut.width_mm;
  const oh = offcut.length_mm;

  if (!rotated) {
    return ow >= pw && oh >= ph;
  }
  return ow >= ph && oh >= pw;
}

export function matchRemnants(
  parts: PricingPartInput[],
  remnants: OffcutInput[],
  kerfMm: number
): OffcutMatchResult {
  const available = remnants.filter((r) => r.status === 'available');
  const matches: OffcutMatch[] = [];
  const matchedPartIds = new Set<string>();

  const sortedParts = [...parts].sort(
    (a, b) => computePartAreaMm2(b) - computePartAreaMm2(a)
  );

  sortedParts.forEach((part) => {
    let best: OffcutMatch | null = null;
    let bestScore = -1;

    available.forEach((offcut) => {
      if (matchedPartIds.has(part.id)) return;

      const fitsNormal = fits(part, offcut, kerfMm, false);
      const fitsRotated = fits(part, offcut, kerfMm, true);
      if (!fitsNormal && !fitsRotated) return;

      const offcutArea = offcut.width_mm * offcut.length_mm;
      const partArea = computePartAreaMm2(part);
      const tightness = offcutArea > 0 ? partArea / offcutArea : 0;
      const savings = offcut.estimated_value > 0 ? offcut.estimated_value : partArea * 0.001;
      const score = tightness * 0.6 + Math.min(1, savings / 1000) * 0.4;

      if (score > bestScore) {
        bestScore = score;
        best = {
          offcut_id: offcut.id,
          part_id: part.id,
          part_name: part.name,
          savings_value: savings,
          fit_score: score,
        };
      }
    });

    if (best) {
      matches.push(best);
      matchedPartIds.add(part.id);
    }
  });

  const totalPartArea = parts.reduce((s, p) => s + computePartAreaMm2(p), 0);
  const matchedArea = matches.reduce((s, m) => {
    const part = parts.find((p) => p.id === m.part_id);
    return s + (part ? computePartAreaMm2(part) : 0);
  }, 0);

  return {
    matches,
    total_savings: matches.reduce((s, m) => s + m.savings_value, 0),
    coverage_pct: totalPartArea > 0 ? (matchedArea / totalPartArea) * 100 : 0,
  };
}

export function estimateSavings(matchResult: OffcutMatchResult): number {
  return matchResult.total_savings;
}
