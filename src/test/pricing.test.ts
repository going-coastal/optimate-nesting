import { describe, it, expect } from 'vitest';
import {
  computeJobCost,
  computePartAreaMm2,
  computeProfit,
  valueWaste,
} from '@/modules/pricing/index';
import type { JobCostInput } from '@/types/pricing';
import { DEFAULT_PRICING_SETTINGS } from '@/types/pricing';

describe('pricing module', () => {
  const baseInput: JobCostInput = {
    parts: [
      { id: 'p1', name: 'Top', width_mm: 600, length_mm: 400, shape_type: 'rectangle' },
      { id: 'p2', name: 'Side', width_mm: 300, length_mm: 200, shape_type: 'rectangle' },
    ],
    slabs: [
      {
        layout_slab_id: 's1',
        stock_slab_id: 'stock1',
        name: 'Carrara',
        width_mm: 3000,
        length_mm: 2000,
        cost_per_unit: 5000,
        charge_per_unit: 8000,
      },
    ],
    slab_usage: [
      {
        layout_slab_id: 's1',
        stock_slab_id: 'stock1',
        used_area_mm2: 600 * 400 + 300 * 200,
        total_area_mm2: 3000 * 2000,
        waste_percentage: 90,
      },
    ],
    project: { labour_cost: 500, edge_cost: 200 },
    settings: DEFAULT_PRICING_SETTINGS,
  };

  it('computePartAreaMm2 for rectangle', () => {
    expect(computePartAreaMm2({ id: '1', name: 'r', width_mm: 100, length_mm: 50, shape_type: 'rectangle' })).toBe(5000);
  });

  it('valueWaste calculates proportional cost', () => {
    expect(valueWaste(1000, 10000, 500)).toBe(50);
  });

  it('computeJobCost returns material and waste values', () => {
    const cost = computeJobCost(baseInput);
    expect(cost.total_material_cost).toBe(5000);
    expect(cost.waste_value).toBeGreaterThan(0);
    expect(cost.total_cost).toBe(5000 + 500 + 200);
    expect(cost.cost_per_part).toHaveLength(2);
  });

  it('computeProfit calculates margin', () => {
    const cost = computeJobCost(baseInput);
    const profit = computeProfit(cost, 8000, 'ZAR', 10);
    expect(profit.selling_price).toBe(8000);
    expect(profit.gross_profit).toBe(8000 - cost.total_cost);
    expect(profit.gross_margin_pct).toBeCloseTo(((8000 - cost.total_cost) / 8000) * 100, 1);
  });
});
