import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Tables, TablesInsert, TablesUpdate } from '@/types/supabase';
import { toast } from 'sonner';
import type { OffcutInput } from '@/types/pricing';
import { matchRemnants } from '@/modules/offcuts/index';
import type { NestingPart } from '@/lib/nesting-types';
import { mapPartsToPricingInput } from './pricing';

type OffCut = Tables<'off_cuts'>;
type OffCutInsert = TablesInsert<'off_cuts'>;
type OffCutUpdate = TablesUpdate<'off_cuts'>;

function mapOffcutRow(row: OffCut): OffcutInput {
  return {
    id: row.id,
    stone_type: row.stone_type,
    stone_name: row.stone_name,
    width_mm: Number(row.width_mm),
    length_mm: Number(row.length_mm),
    thickness_mm: Number(row.thickness_mm),
    estimated_value: Number(row.estimated_value) || 0,
    grain_direction: row.grain_direction ?? 'none',
    status: row.status,
  };
}

export function useOffCuts() {
  const queryClient = useQueryClient();

  const offCutsQuery = useQuery({
    queryKey: ['off-cuts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('off_cuts')
        .select('*')
        .order('stone_name');
      if (error) throw error;
      return data as OffCut[];
    },
  });

  const createOffCut = useMutation({
    mutationFn: async (offCut: Omit<OffCutInsert, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase.from('off_cuts').insert(offCut).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['off-cuts'] });
      toast.success('Off-cut added successfully');
    },
    onError: () => toast.error('Failed to add off-cut. Make sure you have admin permissions.'),
  });

  const updateOffCut = useMutation({
    mutationFn: async ({ id, ...updates }: OffCutUpdate & { id: string }) => {
      const { data, error } = await supabase.from('off_cuts').update(updates).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['off-cuts'] });
      toast.success('Off-cut updated successfully');
    },
    onError: () => toast.error('Failed to update off-cut.'),
  });

  const deleteOffCut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('off_cuts').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['off-cuts'] });
      toast.success('Off-cut deleted successfully');
    },
    onError: () => toast.error('Failed to delete off-cut.'),
  });

  const reserveOffcutForLayout = useMutation({
    mutationFn: async ({
      projectId,
      offCutId,
      partId,
    }: {
      projectId: string;
      offCutId: string;
      partId?: string;
    }) => {
      const { error } = await supabase.rpc('reserve_offcut_for_layout', {
        p_project_id: projectId,
        p_off_cut_id: offCutId,
        p_part_id: partId ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['off-cuts'] });
    },
  });

  const releaseOffcutFromLayout = useMutation({
    mutationFn: async ({ projectId, offCutId }: { projectId: string; offCutId: string }) => {
      const { error } = await supabase.rpc('release_offcut_from_layout', {
        p_project_id: projectId,
        p_off_cut_id: offCutId,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['off-cuts'] });
    },
  });

  const availableOffcuts: OffcutInput[] = (offCutsQuery.data ?? []).map(mapOffcutRow);

  return {
    offCuts: offCutsQuery.data ?? [],
    availableOffcuts,
    isLoading: offCutsQuery.isLoading,
    error: offCutsQuery.error,
    createOffCut,
    updateOffCut,
    deleteOffCut,
    reserveOffcutForLayout,
    releaseOffcutFromLayout,
  };
}

export function useOffcutMatching(_projectId: string | null, parts: NestingPart[]) {
  const { availableOffcuts } = useOffCuts();

  return {
    matchResult: matchRemnants(
      mapPartsToPricingInput(parts),
      availableOffcuts.filter((o) => o.status === 'available'),
      3
    ),
    availableOffcuts,
  };
}
