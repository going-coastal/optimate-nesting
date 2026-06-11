import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { DashboardMetrics } from '@/types/pricing';
import { DEFAULT_PRICING_SETTINGS } from '@/types/pricing';

export function useDashboardMetrics() {
  return useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: async (): Promise<DashboardMetrics> => {
      const [projectsRes, layoutsRes, offcutsRes, slabsRes, snapshotsRes, settingsRes] =
        await Promise.all([
          supabase
            .from('projects')
            .select('id, name, status, clients(name)')
            .in('status', ['in_progress', 'optimized', 'cutting']),
          supabase
            .from('job_layouts')
            .select('project_id, gross_profit, gross_margin_pct, waste_value, is_current')
            .eq('is_current', true),
          supabase.from('off_cuts').select('estimated_value, status, quantity, reserved_quantity'),
          supabase.from('stock_slabs').select('id, stone_name, quantity, reserved_quantity'),
          supabase
            .from('job_cost_snapshots')
            .select('waste_value, created_at')
            .order('created_at', { ascending: false })
            .limit(500),
          supabase.from('pricing_settings').select('target_margin_pct').limit(1).maybeSingle(),
        ]);

      const targetMargin = Number(settingsRes.data?.target_margin_pct) || DEFAULT_PRICING_SETTINGS.target_margin_pct;
      const layouts = (layoutsRes.data ?? []) as Array<{
        project_id: string;
        gross_profit: number;
        gross_margin_pct: number;
        waste_value: number;
      }>;
      const projects = (projectsRes.data ?? []) as Array<{
        id: string;
        name: string;
        clients: { name: string } | null;
      }>;

      const layoutByProject = new Map(layouts.map((l) => [l.project_id, l]));

      const profitInProduction = layouts.reduce((s, l) => s + Number(l.gross_profit || 0), 0);
      const margins = layouts.map((l) => Number(l.gross_margin_pct || 0));
      const averageMargin = margins.length
        ? margins.reduce((a, b) => a + b, 0) / margins.length
        : 0;

      const offcuts = offcutsRes.data ?? [];
      const recoverableOffcutValue = offcuts
        .filter((o) => o.status === 'available')
        .reduce(
          (s: number, o: { estimated_value?: number; quantity?: number }) =>
            s + Number(o.estimated_value || 0) * Number(o.quantity || 1),
          0
        );

      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const snapshots = (snapshotsRes.data ?? []) as Array<{ waste_value: number; created_at: string }>;
      const monthlyWasteValue = snapshots
        .filter((s) => new Date(s.created_at) >= monthStart)
        .reduce((sum, s) => sum + Number(s.waste_value || 0), 0);

      const monthlyTrend: Record<string, number> = {};
      snapshots.forEach((s) => {
        const d = new Date(s.created_at);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthlyTrend[key] = (monthlyTrend[key] || 0) + Number(s.waste_value || 0);
      });

      const weakMarginJobs = projects
        .map((p) => {
          const layout = layoutByProject.get(p.id);
          if (!layout) return null;
          return {
            project_id: p.id,
            project_name: p.name,
            client_name: p.clients?.name,
            margin_pct: Number(layout.gross_margin_pct),
            profit: Number(layout.gross_profit),
          };
        })
        .filter((j): j is NonNullable<typeof j> => j != null && j.margin_pct < targetMargin)
        .sort((a, b) => a.margin_pct - b.margin_pct);

      const slabs = slabsRes.data ?? [];
      const underusedSlabs = slabs
        .map((s: { id: string; stone_name: string; quantity: number; reserved_quantity: number }) => ({
          slab_id: s.id,
          stone_name: s.stone_name,
          quantity: s.quantity,
          available: Math.max(0, s.quantity - (s.reserved_quantity || 0)),
        }))
        .filter((s) => s.available >= 3)
        .slice(0, 10);

      return {
        profit_in_production: profitInProduction,
        average_margin_pct: averageMargin,
        recoverable_offcut_value: recoverableOffcutValue,
        monthly_waste_value: monthlyWasteValue,
        weak_margin_jobs: weakMarginJobs,
        underused_slabs: underusedSlabs,
        monthly_waste_trend: Object.entries(monthlyTrend)
          .sort(([a], [b]) => a.localeCompare(b))
          .slice(-6)
          .map(([month, waste_value]) => ({ month, waste_value })),
      };
    },
  });
}
