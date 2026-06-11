import type {
  DecisionInsight,
  JobCostBreakdown,
  MaterialRecommendation,
  OffcutMatchResult,
  PricingSettings,
  ProfitSummary,
} from '@/types/pricing';

export interface InsightInput {
  cost: JobCostBreakdown;
  profit: ProfitSummary;
  settings: PricingSettings;
  recommendations?: MaterialRecommendation[];
  offcutMatch?: OffcutMatchResult;
  alternateSaving?: number;
  layoutProfitGainPct?: number;
  slabsReserved?: number;
  slabsNeeded?: number;
}

export function buildInsights(input: InsightInput): DecisionInsight[] {
  const insights: DecisionInsight[] = [];
  const { cost, profit, settings, recommendations, offcutMatch } = input;
  const targetMargin = input.cost.total_cost > 0
    ? (settings.target_margin_pct ?? 30)
    : settings.target_margin_pct;

  if (profit.gross_margin_pct < targetMargin) {
    insights.push({
      type: 'MARGIN_ALERT',
      severity: profit.gross_margin_pct < targetMargin * 0.5 ? 'critical' : 'warning',
      message: `Margin (${profit.gross_margin_pct.toFixed(1)}%) is below your ${targetMargin}% target.`,
      delta_value: targetMargin - profit.gross_margin_pct,
      suggested_action: 'Review material selection or increase quoted price before cutting.',
    });
  }

  if (cost.waste_value > settings.max_waste_value) {
    insights.push({
      type: 'WASTE_THRESHOLD',
      severity: 'warning',
      message: `Waste value (${formatCurrency(cost.waste_value, profit.currency)}) exceeds your ${formatCurrency(settings.max_waste_value, profit.currency)} threshold.`,
      delta_value: cost.waste_value - settings.max_waste_value,
      suggested_action: 'Try a different slab or layout to reduce waste.',
    });
  }

  if (profit.waste_percentage > settings.max_waste_pct) {
    insights.push({
      type: 'WASTE_THRESHOLD',
      severity: 'info',
      message: `Waste percentage (${profit.waste_percentage.toFixed(1)}%) exceeds your ${settings.max_waste_pct}% limit.`,
      suggested_action: 'Consider offcut reuse or smaller slab selection.',
    });
  }

  if (offcutMatch && offcutMatch.matches.length > 0) {
    insights.push({
      type: 'OFFCUT_OPPORTUNITY',
      severity: 'info',
      message: `Existing offcuts can satisfy ${offcutMatch.coverage_pct.toFixed(0)}% of this job, saving ~${formatCurrency(offcutMatch.total_savings, profit.currency)}.`,
      delta_value: offcutMatch.total_savings,
      suggested_action: 'Prioritize matched offcuts before stock slabs.',
    });
  }

  if (input.alternateSaving != null && input.alternateSaving > 0) {
    insights.push({
      type: 'MATERIAL_SAVING',
      severity: 'info',
      message: `Using the recommended slab saves ${formatCurrency(input.alternateSaving, profit.currency)}.`,
      delta_value: input.alternateSaving,
      suggested_action: 'Apply the cheapest or highest-profit recommendation.',
    });
  }

  if (input.layoutProfitGainPct != null && input.layoutProfitGainPct > 0) {
    insights.push({
      type: 'LAYOUT_PROFIT_GAIN',
      severity: 'info',
      message: `This layout increases profit by ${input.layoutProfitGainPct.toFixed(1)}%.`,
      delta_value: input.layoutProfitGainPct,
    });
  }

  if (
    input.slabsReserved != null &&
    input.slabsNeeded != null &&
    input.slabsReserved > input.slabsNeeded
  ) {
    insights.push({
      type: 'OVER_RESERVATION',
      severity: 'warning',
      message: `You're reserving ${input.slabsReserved} slabs; ${input.slabsNeeded} cover this job.`,
      suggested_action: 'Release unused slab units to stock.',
    });
  }

  const cheapest = recommendations?.find((r) => r.strategy === 'cheapest');
  const balanced = recommendations?.find((r) => r.strategy === 'balanced');
  if (cheapest && balanced && cheapest.candidate.candidate_id !== balanced.candidate.candidate_id) {
    const saving = balanced.candidate.total_material_cost - cheapest.candidate.total_material_cost;
    if (saving > 0 && !insights.some((i) => i.type === 'MATERIAL_SAVING')) {
      insights.push({
        type: 'MATERIAL_SAVING',
        severity: 'info',
        message: `Cheapest option saves ${formatCurrency(saving, profit.currency)} vs balanced choice.`,
        delta_value: saving,
      });
    }
  }

  const severityOrder = { critical: 0, warning: 1, info: 2 };
  return insights.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

function formatCurrency(value: number, currency: string): string {
  const symbol = currency === 'ZAR' ? 'R' : currency;
  return `${symbol}${value.toFixed(0)}`;
}
