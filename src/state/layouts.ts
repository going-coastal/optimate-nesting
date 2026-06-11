import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { NestingResult } from '@/lib/nesting-types';
import { toast } from 'sonner';
import type { JobCostBreakdown, ProfitSummary } from '@/types/pricing';

export interface JobLayoutRow {
  id: string;
  project_id: string;
  layout_data: NestingResult;
  waste_percentage: number;
  waste_value: number;
  material_cost: number;
  selling_price: number;
  gross_profit: number;
  gross_margin_pct: number;
  version: number;
  is_current: boolean;
  created_at: string;
}

export function useJobLayouts(projectId: string | null) {
  const queryClient = useQueryClient();

  const layoutsQuery = useQuery({
    queryKey: ['job-layouts', projectId],
    enabled: !!projectId,
    queryFn: async () => {
      if (!projectId) return [];
      const { data, error } = await supabase
        .from('job_layouts')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as JobLayoutRow[];
    },
  });

  const saveLayout = useMutation({
    mutationFn: async (params: {
      projectId: string;
      layoutData: NestingResult;
      cost: JobCostBreakdown;
      profit: ProfitSummary;
    }) => {
      const { projectId, layoutData, cost, profit } = params;

      await supabase
        .from('job_layouts')
        .update({ is_current: false })
        .eq('project_id', projectId)
        .eq('is_current', true);

      const { data: existing } = await supabase
        .from('job_layouts')
        .select('version')
        .eq('project_id', projectId)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextVersion = (existing?.version ?? 0) + 1;
      const avgWaste =
        layoutData.slabUsage.reduce((s, u) => s + u.wastePercentage, 0) /
        Math.max(1, layoutData.slabUsage.length);

      const { data, error } = await supabase
        .from('job_layouts')
        .insert({
          project_id: projectId,
          layout_data: layoutData,
          waste_percentage: avgWaste,
          waste_value: cost.waste_value,
          material_cost: cost.total_material_cost,
          selling_price: profit.selling_price,
          gross_profit: profit.gross_profit,
          gross_margin_pct: profit.gross_margin_pct,
          version: nextVersion,
          is_current: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data as unknown as JobLayoutRow;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['job-layouts', vars.projectId] });
      toast.success('Layout saved');
    },
    onError: () => toast.error('Failed to save layout'),
  });

  const currentLayout = (layoutsQuery.data ?? []).find((l) => l.is_current);

  return {
    layouts: layoutsQuery.data ?? [],
    currentLayout,
    isLoading: layoutsQuery.isLoading,
    saveLayout,
  };
}
