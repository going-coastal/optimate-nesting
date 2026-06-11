// Dependency-free pricing types for the Profit Engine

export interface PricingSettings {
  id?: string;
  organization_id?: string | null;
  target_margin_pct: number;
  max_waste_value: number;
  max_waste_pct: number;
  offcut_writedown_factor: number;
  currency: string;
  balance_weight_profit: number;
  balance_weight_waste: number;
  balance_weight_cost: number;
  balance_weight_offcut: number;
}

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  target_margin_pct: 30,
  max_waste_value: 1000,
  max_waste_pct: 25,
  offcut_writedown_factor: 0.5,
  currency: 'ZAR',
  balance_weight_profit: 0.4,
  balance_weight_waste: 0.3,
  balance_weight_cost: 0.2,
  balance_weight_offcut: 0.1,
};

export interface PricingPartInput {
  id: string;
  name: string;
  width_mm: number;
  length_mm: number;
  shape_type: 'rectangle' | 'l_shape' | 'circle' | 'arc' | 'custom';
  shape_data?: Record<string, unknown> | null;
}

export interface PricingSlabInput {
  layout_slab_id: string;
  stock_slab_id: string;
  name: string;
  width_mm: number;
  length_mm: number;
  cost_per_unit: number;
  charge_per_unit: number;
}

export interface SlabUsageInput {
  layout_slab_id: string;
  stock_slab_id: string;
  used_area_mm2: number;
  total_area_mm2: number;
  waste_percentage: number;
}

export interface ProjectCommercialInput {
  labour_cost: number;
  edge_cost: number;
  quoted_price?: number | null;
  target_margin_pct?: number | null;
}

export interface PartCost {
  part_id: string;
  part_name: string;
  area_mm2: number;
  material_cost: number;
  cost_share_pct: number;
}

export interface SlabCostBreakdown {
  layout_slab_id: string;
  stock_slab_id: string;
  name: string;
  material_cost: number;
  waste_area_mm2: number;
  waste_value: number;
  waste_percentage: number;
  used_area_mm2: number;
  total_area_mm2: number;
}

export interface JobCostBreakdown {
  total_material_cost: number;
  material_used_area_mm2: number;
  waste_area_mm2: number;
  waste_value: number;
  labour_cost: number;
  edge_cost: number;
  total_cost: number;
  cost_per_part: PartCost[];
  slab_breakdown: SlabCostBreakdown[];
  slabs_consumed: number;
}

export interface ProfitSummary {
  selling_price: number;
  total_cost: number;
  gross_profit: number;
  gross_margin_pct: number;
  profit_per_slab: number;
  profit_per_project: number;
  waste_value: number;
  waste_percentage: number;
  currency: string;
}

export interface JobCostInput {
  parts: PricingPartInput[];
  slabs: PricingSlabInput[];
  slab_usage: SlabUsageInput[];
  project: ProjectCommercialInput;
  settings: PricingSettings;
}

export interface MaterialCandidateMetrics {
  candidate_id: string;
  label: string;
  stock_slab_ids: string[];
  total_material_cost: number;
  waste_value: number;
  waste_percentage: number;
  selling_price: number;
  gross_profit: number;
  gross_margin_pct: number;
  offcuts_used: number;
  reasons: string[];
}

export type RecommendationStrategy =
  | 'cheapest'
  | 'highest_profit'
  | 'lowest_waste'
  | 'balanced';

export interface MaterialRecommendation {
  strategy: RecommendationStrategy;
  candidate: MaterialCandidateMetrics;
  rank: number;
}

export interface OffcutInput {
  id: string;
  stone_type: string;
  stone_name: string;
  width_mm: number;
  length_mm: number;
  thickness_mm: number;
  estimated_value: number;
  grain_direction?: 'horizontal' | 'vertical' | 'none';
  status: 'available' | 'reserved' | 'used' | 'scrapped';
}

export interface OffcutMatch {
  offcut_id: string;
  part_id: string;
  part_name: string;
  savings_value: number;
  fit_score: number;
}

export interface OffcutMatchResult {
  matches: OffcutMatch[];
  total_savings: number;
  coverage_pct: number;
}

export type InsightSeverity = 'info' | 'warning' | 'critical';

export type InsightType =
  | 'MATERIAL_SAVING'
  | 'LAYOUT_PROFIT_GAIN'
  | 'OFFCUT_OPPORTUNITY'
  | 'WASTE_THRESHOLD'
  | 'MARGIN_ALERT'
  | 'OVER_RESERVATION';

export interface DecisionInsight {
  type: InsightType;
  severity: InsightSeverity;
  message: string;
  delta_value?: number;
  suggested_action?: string;
}

export interface DashboardMetrics {
  profit_in_production: number;
  average_margin_pct: number;
  recoverable_offcut_value: number;
  monthly_waste_value: number;
  weak_margin_jobs: Array<{
    project_id: string;
    project_name: string;
    client_name?: string;
    margin_pct: number;
    profit: number;
  }>;
  underused_slabs: Array<{
    slab_id: string;
    stone_name: string;
    quantity: number;
    available: number;
  }>;
  monthly_waste_trend: Array<{ month: string; waste_value: number }>;
}
