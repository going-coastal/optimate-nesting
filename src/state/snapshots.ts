import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export function useJobCostSnapshots(projectId: string | null) {
  const queryClient = useQueryClient();

  const snapshotsQuery = useQuery({
    queryKey: ['job-cost-snapshots', projectId],
    enabled: !!projectId,
    queryFn: async () => {
      if (!projectId) return [];
      const { data, error } = await supabase
        .from('job_cost_snapshots')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const createSnapshot = useMutation({
    mutationFn: async (params: {
      projectId: string;
      snapshotType: 'quote' | 'completion';
      materialCost: number;
      wasteValue: number;
      labourCost: number;
      edgeCost: number;
      sellingPrice: number;
      grossProfit: number;
      grossMarginPct: number;
      layoutId?: string;
      notes?: string;
    }) => {
      const { error } = await supabase.from('job_cost_snapshots').insert({
        project_id: params.projectId,
        snapshot_type: params.snapshotType,
        material_cost: params.materialCost,
        waste_value: params.wasteValue,
        labour_cost: params.labourCost,
        edge_cost: params.edgeCost,
        selling_price: params.sellingPrice,
        gross_profit: params.grossProfit,
        gross_margin_pct: params.grossMarginPct,
        layout_id: params.layoutId ?? null,
        notes: params.notes ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['job-cost-snapshots', vars.projectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-metrics'] });
      toast.success('Quote snapshot saved');
    },
    onError: () => toast.error('Failed to save snapshot'),
  });

  return {
    snapshots: snapshotsQuery.data ?? [],
    isLoading: snapshotsQuery.isLoading,
    createSnapshot,
  };
}
