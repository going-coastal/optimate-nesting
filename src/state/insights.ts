import { useMemo } from 'react';
import type { NestingPart, NestingResult, NestingSlab } from '@/lib/nesting-types';
import type { Tables } from '@/types/supabase';
import { buildInsights } from '@/modules/decision/index';
import type { DecisionInsight } from '@/types/pricing';
import {
  useLayoutProfit,
  usePricingSettings,
  useProjectCommercial,
} from './pricing';
import { useMaterialRecommendation } from './recommendation';
import { useOffcutMatching } from './offcuts';

type StockSlab = Tables<'stock_slabs'>;

export function useDecisionInsights(params: {
  projectId: string | null;
  parts: NestingPart[];
  nestingSlabs: NestingSlab[];
  result: NestingResult | null;
  stockSlabs: StockSlab[];
}) {
  const layoutProfit = useLayoutProfit({
    parts: params.parts,
    nestingSlabs: params.nestingSlabs,
    result: params.result,
    stockSlabs: params.stockSlabs,
    projectId: params.projectId,
  });
  const { data: settings } = usePricingSettings();
  const { data: projectCommercial } = useProjectCommercial(params.projectId);
  const { recommendations } = useMaterialRecommendation(params.projectId, params.parts);
  const { matchResult } = useOffcutMatching(params.projectId, params.parts);

  const insights = useMemo((): DecisionInsight[] => {
    if (!layoutProfit || !settings) return [];

    const slabsNeeded = layoutProfit.cost.slabs_consumed;
    const slabsReserved = params.nestingSlabs.length;

    let alternateSaving = 0;
    if (recommendations.length >= 2) {
      const currentCost = layoutProfit.cost.total_material_cost;
      const cheapest = recommendations.find((r) => r.strategy === 'cheapest');
      if (cheapest) {
        alternateSaving = Math.max(0, currentCost - cheapest.candidate.total_material_cost);
      }
    }

    return buildInsights({
      cost: layoutProfit.cost,
      profit: layoutProfit.profit,
      settings: {
        ...settings,
        target_margin_pct:
          projectCommercial?.target_margin_pct ?? settings.target_margin_pct,
      },
      recommendations,
      offcutMatch: matchResult,
      alternateSaving,
      slabsReserved,
      slabsNeeded,
    });
  }, [
    layoutProfit,
    settings,
    projectCommercial,
    recommendations,
    matchResult,
    params.nestingSlabs.length,
  ]);

  return { insights, layoutProfit };
}
