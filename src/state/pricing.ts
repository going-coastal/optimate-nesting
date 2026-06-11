import { useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/types/supabase';
import type { NestingPart, NestingResult, NestingSlab } from '@/lib/nesting-types';
import {
  computeJobCost,
  computeProfit,
  computeSellingPriceFromSlabs,
} from '@/modules/pricing/index';
import type {
  JobCostBreakdown,
  JobCostInput,
  PricingPartInput,
  PricingSettings,
  PricingSlabInput,
  ProfitSummary,
  ProjectCommercialInput,
  SlabUsageInput,
} from '@/types/pricing';
import { DEFAULT_PRICING_SETTINGS as DEFAULT_SETTINGS } from '@/types/pricing';

type StockSlab = Tables<'stock_slabs'>;
type ProjectRow = Tables<'projects'>;

export function mapPartsToPricingInput(parts: NestingPart[]): PricingPartInput[] {
  return parts.map((p) => ({
    id: p.id,
    name: p.name,
    width_mm: p.width,
    length_mm: p.height,
    shape_type: p.shapeType,
    shape_data: p.shapeData as Record<string, unknown> | undefined,
  }));
}

export function mapSlabsToPricingInput(
  nestingSlabs: NestingSlab[],
  stockSlabs: StockSlab[]
): PricingSlabInput[] {
  return nestingSlabs.map((ns) => {
    const stockId = ns.stockSlabId ?? ns.id.split('::')[0];
    const stock = stockSlabs.find((s) => s.id === stockId);
    return {
      layout_slab_id: ns.id,
      stock_slab_id: stockId,
      name: ns.name,
      width_mm: ns.width,
      length_mm: ns.height,
      cost_per_unit: Number(stock?.cost_per_unit) || 0,
      charge_per_unit: Number(stock?.charge_per_unit) || 0,
    };
  });
}

export function mapResultToSlabUsage(
  result: NestingResult,
  nestingSlabs: NestingSlab[]
): SlabUsageInput[] {
  return result.slabUsage.map((usage) => {
    const slab = nestingSlabs.find((s) => s.id === usage.slabId);
    return {
      layout_slab_id: usage.slabId,
      stock_slab_id: slab?.stockSlabId ?? usage.slabId,
      used_area_mm2: usage.usedArea,
      total_area_mm2: usage.totalArea,
      waste_percentage: usage.wastePercentage,
    };
  });
}

export function buildJobCostInput(params: {
  parts: NestingPart[];
  nestingSlabs: NestingSlab[];
  result: NestingResult;
  stockSlabs: StockSlab[];
  project?: ProjectCommercialInput | null;
  settings?: PricingSettings;
}): JobCostInput {
  const parts = mapPartsToPricingInput(params.parts);
  const slabs = mapSlabsToPricingInput(params.nestingSlabs, params.stockSlabs);
  const slab_usage = mapResultToSlabUsage(params.result, params.nestingSlabs);

  return {
    parts,
    slabs,
    slab_usage,
    project: params.project ?? { labour_cost: 0, edge_cost: 0 },
    settings: params.settings ?? DEFAULT_SETTINGS,
  };
}

export function computeLayoutProfit(params: {
  parts: NestingPart[];
  nestingSlabs: NestingSlab[];
  result: NestingResult | null;
  stockSlabs: StockSlab[];
  project?: ProjectCommercialInput | null;
  settings?: PricingSettings;
}): { cost: JobCostBreakdown; profit: ProfitSummary } | null {
  if (!params.result || params.result.slabUsage.length === 0) return null;

  const input = buildJobCostInput(params);
  const cost = computeJobCost(input);
  const avgWaste =
    params.result.slabUsage.reduce((s, u) => s + u.wastePercentage, 0) /
    params.result.slabUsage.length;
  const sellingPrice = computeSellingPriceFromSlabs(
    input.slabs,
    input.slab_usage,
    params.project?.quoted_price
  );
  const profit = computeProfit(cost, sellingPrice, input.settings.currency, avgWaste);
  return { cost, profit };
}

export function usePricingSettings() {
  return useQuery({
    queryKey: ['pricing-settings'],
    queryFn: async (): Promise<PricingSettings> => {
      const { data, error } = await supabase
        .from('pricing_settings')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return DEFAULT_SETTINGS;
      return {
        id: data.id,
        organization_id: data.organization_id,
        target_margin_pct: Number(data.target_margin_pct),
        max_waste_value: Number(data.max_waste_value),
        max_waste_pct: Number(data.max_waste_pct),
        offcut_writedown_factor: Number(data.offcut_writedown_factor),
        currency: data.currency ?? 'ZAR',
        balance_weight_profit: Number(data.balance_weight_profit ?? 0.4),
        balance_weight_waste: Number(data.balance_weight_waste ?? 0.3),
        balance_weight_cost: Number(data.balance_weight_cost ?? 0.2),
        balance_weight_offcut: Number(data.balance_weight_offcut ?? 0.1),
      };
    },
  });
}

export function useProjectCommercial(projectId: string | null) {
  return useQuery({
    queryKey: ['project-commercial', projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<ProjectCommercialInput | null> => {
      if (!projectId) return null;
      const { data, error } = await supabase
        .from('projects')
        .select('labour_cost, edge_cost, quoted_price, target_margin_pct')
        .eq('id', projectId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const row = data as ProjectRow & {
        labour_cost?: number;
        edge_cost?: number;
        quoted_price?: number;
        target_margin_pct?: number;
      };
      return {
        labour_cost: Number(row.labour_cost) || 0,
        edge_cost: Number(row.edge_cost) || 0,
        quoted_price: row.quoted_price != null ? Number(row.quoted_price) : null,
        target_margin_pct: row.target_margin_pct != null ? Number(row.target_margin_pct) : null,
      };
    },
  });
}

export function useLayoutProfit(params: {
  parts: NestingPart[];
  nestingSlabs: NestingSlab[];
  result: NestingResult | null;
  stockSlabs: StockSlab[];
  projectId?: string | null;
}) {
  const { data: settings } = usePricingSettings();
  const { data: projectCommercial } = useProjectCommercial(params.projectId ?? null);

  return useMemo(() => {
    if (!params.result) return null;
    return computeLayoutProfit({
      ...params,
      project: projectCommercial ?? undefined,
      settings: settings ?? DEFAULT_SETTINGS,
    });
  }, [params.parts, params.nestingSlabs, params.result, params.stockSlabs, projectCommercial, settings]);
}

export function useJobCosting(projectId: string | null) {
  const { data: settings } = usePricingSettings();
  const { data: projectCommercial } = useProjectCommercial(projectId);

  return {
    settings: settings ?? DEFAULT_SETTINGS,
    projectCommercial,
    computeFromLayout: (layoutParams: Omit<Parameters<typeof computeLayoutProfit>[0], 'project' | 'settings'>) =>
      computeLayoutProfit({
        ...layoutParams,
        project: projectCommercial ?? undefined,
        settings: settings ?? DEFAULT_SETTINGS,
      }),
  };
}

export function useProfitAnalysis(projectId: string | null) {
  return useJobCosting(projectId);
}

export function useUpdatePricingSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (updates: Partial<PricingSettings>) => {
      const { data: existing } = await supabase
        .from('pricing_settings')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (existing?.id) {
        const { error } = await supabase
          .from('pricing_settings')
          .update(updates)
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('pricing_settings')
          .insert({ ...DEFAULT_SETTINGS, ...updates });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-settings'] });
    },
  });
}
