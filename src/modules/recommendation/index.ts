import type {
  MaterialCandidateMetrics,
  MaterialRecommendation,
  PricingSettings,
  RecommendationStrategy,
} from '@/types/pricing';

function normalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return values.map(() => 1);
  return values.map((v) => (v - min) / (max - min));
}

function rankByStrategy(
  candidates: MaterialCandidateMetrics[],
  strategy: RecommendationStrategy,
  settings: PricingSettings
): MaterialCandidateMetrics[] {
  const sorted = [...candidates];

  switch (strategy) {
    case 'cheapest':
      sorted.sort((a, b) => a.total_material_cost - b.total_material_cost);
      break;
    case 'highest_profit':
      sorted.sort((a, b) => b.gross_profit - a.gross_profit);
      break;
    case 'lowest_waste':
      sorted.sort((a, b) => a.waste_value - b.waste_value);
      break;
    case 'balanced': {
      const profits = normalize(sorted.map((c) => c.gross_profit));
      const wasteNeg = normalize(sorted.map((c) => -c.waste_value));
      const costNeg = normalize(sorted.map((c) => -c.total_material_cost));
      const offcutBonus = normalize(sorted.map((c) => c.offcuts_used));
      sorted.sort((a, b) => {
        const idxA = candidates.indexOf(a);
        const idxB = candidates.indexOf(b);
        const scoreA =
          settings.balance_weight_profit * profits[idxA] +
          settings.balance_weight_waste * wasteNeg[idxA] +
          settings.balance_weight_cost * costNeg[idxA] +
          settings.balance_weight_offcut * offcutBonus[idxA];
        const scoreB =
          settings.balance_weight_profit * profits[idxB] +
          settings.balance_weight_waste * wasteNeg[idxB] +
          settings.balance_weight_cost * costNeg[idxB] +
          settings.balance_weight_offcut * offcutBonus[idxB];
        return scoreB - scoreA;
      });
      break;
    }
  }

  return sorted;
}

export function rankSlabs(
  candidates: MaterialCandidateMetrics[],
  settings: PricingSettings
): MaterialRecommendation[] {
  const strategies: RecommendationStrategy[] = [
    'cheapest',
    'highest_profit',
    'lowest_waste',
    'balanced',
  ];

  const recommendations: MaterialRecommendation[] = [];

  strategies.forEach((strategy) => {
    const ranked = rankByStrategy(candidates, strategy, settings);
    const top = ranked[0];
    if (!top) return;

    const reasons: string[] = [...top.reasons];
    if (strategy === 'cheapest') {
      reasons.push('Lowest total material cost among candidates.');
    } else if (strategy === 'highest_profit') {
      reasons.push('Highest gross profit after material and job costs.');
    } else if (strategy === 'lowest_waste') {
      reasons.push('Lowest monetary waste value.');
    } else {
      reasons.push('Best composite score across profit, waste, cost, and offcut reuse.');
    }

    recommendations.push({
      strategy,
      candidate: { ...top, reasons },
      rank: 1,
    });
  });

  return recommendations;
}
