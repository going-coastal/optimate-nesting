import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/types/supabase';
import type { NestingPart } from '@/lib/nesting-types';
import { rankSlabs } from '@/modules/recommendation/index';
import {
  computeJobCost,
  computeProfit,
  computeSellingPriceFromSlabs,
} from '@/modules/pricing/index';
import type { MaterialCandidateMetrics, MaterialRecommendation } from '@/types/pricing';
import {
  mapPartsToPricingInput,
  usePricingSettings,
  useProjectCommercial,
} from './pricing';
import { DEFAULT_PRICING_SETTINGS } from '@/types/pricing';

type StockSlab = Tables<'stock_slabs'>;

function buildCandidateFromSlab(
  slab: StockSlab,
  parts: NestingPart[],
  projectCommercial: { labour_cost: number; edge_cost: number; quoted_price?: number | null },
  settings: typeof DEFAULT_PRICING_SETTINGS
): MaterialCandidateMetrics {
  const pricingParts = mapPartsToPricingInput(parts);
  const totalPartArea = pricingParts.reduce(
    (s, p) => s + p.width_mm * p.length_mm,
    0
  );
  const slabArea = slab.width_mm * slab.length_mm;
  const slabsNeeded = Math.max(1, Math.ceil(totalPartArea / Math.max(slabArea, 1)));

  const layoutSlabId = `${slab.id}::candidate`;
  const slabs = Array.from({ length: slabsNeeded }, (_, i) => ({
    layout_slab_id: `${layoutSlabId}-${i}`,
    stock_slab_id: slab.id,
    name: `${slab.stone_name} #${i + 1}`,
    width_mm: Number(slab.width_mm),
    length_mm: Number(slab.length_mm),
    cost_per_unit: Number(slab.cost_per_unit) || 0,
    charge_per_unit: Number(slab.charge_per_unit) || 0,
  }));

  const usedArea = Math.min(totalPartArea, slabArea * slabsNeeded);
  const totalArea = slabArea * slabsNeeded;
  const wastePct = totalArea > 0 ? ((totalArea - usedArea) / totalArea) * 100 : 0;

  const slab_usage = slabs.map((s) => ({
    layout_slab_id: s.layout_slab_id,
    stock_slab_id: s.stock_slab_id,
    used_area_mm2: usedArea / slabs.length,
    total_area_mm2: s.width_mm * s.length_mm,
    waste_percentage: wastePct,
  }));

  const cost = computeJobCost({
    parts: pricingParts,
    slabs,
    slab_usage,
    project: projectCommercial,
    settings,
  });

  const sellingPrice = computeSellingPriceFromSlabs(
    slabs,
    slab_usage,
    projectCommercial.quoted_price
  );
  const profit = computeProfit(cost, sellingPrice, settings.currency, wastePct);

  return {
    candidate_id: slab.id,
    label: `${slab.stone_name} (${slab.stone_type})`,
    stock_slab_ids: [slab.id],
    total_material_cost: cost.total_material_cost,
    waste_value: cost.waste_value,
    waste_percentage: wastePct,
    selling_price: profit.selling_price,
    gross_profit: profit.gross_profit,
    gross_margin_pct: profit.gross_margin_pct,
    offcuts_used: 0,
    reasons: [`Requires ~${slabsNeeded} slab(s)`, `${wastePct.toFixed(1)}% estimated waste`],
  };
}

export function useMaterialRecommendation(
  projectId: string | null,
  parts: NestingPart[]
) {
  const { data: settings } = usePricingSettings();
  const { data: projectCommercial } = useProjectCommercial(projectId);

  const stockQuery = useQuery({
    queryKey: ['stock-slabs-for-recommendation'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('stock_slabs')
        .select('*')
        .gt('quantity', 0);
      if (error) throw error;
      return data as StockSlab[];
    },
  });

  const recommendations = useMemo((): MaterialRecommendation[] => {
    const slabs = stockQuery.data ?? [];
    if (slabs.length === 0 || parts.length === 0) return [];

    const commercial = projectCommercial ?? { labour_cost: 0, edge_cost: 0 };
    const pricingSettings = settings ?? DEFAULT_PRICING_SETTINGS;

    const candidates = slabs.map((slab) =>
      buildCandidateFromSlab(slab, parts, commercial, pricingSettings)
    );

    return rankSlabs(candidates, pricingSettings);
  }, [stockQuery.data, parts, projectCommercial, settings]);

  return {
    recommendations,
    isLoading: stockQuery.isLoading,
    candidates: stockQuery.data ?? [],
  };
}
