import type {
  JobCostBreakdown,
  JobCostInput,
  PartCost,
  PricingPartInput,
  ProfitSummary,
  SlabCostBreakdown,
  SlabUsageInput,
} from '@/types/pricing';

const MM2_TO_M2 = 1_000_000;

export function computePartAreaMm2(part: PricingPartInput): number {
  const w = Number(part.width_mm) || 0;
  const h = Number(part.length_mm) || 0;

  switch (part.shape_type) {
    case 'circle': {
      const data = part.shape_data as { radius?: number } | undefined;
      const r = data?.radius ?? w / 2;
      return Math.PI * r * r;
    }
    case 'arc': {
      const data = part.shape_data as { radius?: number; startAngle?: number; endAngle?: number } | undefined;
      const r = data?.radius ?? w / 2;
      const start = data?.startAngle ?? 0;
      const end = data?.endAngle ?? 90;
      const sweep = Math.abs(end - start) * (Math.PI / 180);
      return 0.5 * r * r * sweep;
    }
    case 'l_shape': {
      const data = part.shape_data as {
        mainWidth?: number;
        mainHeight?: number;
        cutoutWidth?: number;
        cutoutHeight?: number;
      } | undefined;
      if (data?.mainWidth && data?.mainHeight) {
        const main = data.mainWidth * data.mainHeight;
        const cutout = (data.cutoutWidth ?? 0) * (data.cutoutHeight ?? 0);
        return Math.max(0, main - cutout);
      }
      return w * h;
    }
    default:
      return w * h;
  }
}

export function valueWaste(
  wasteAreaMm2: number,
  slabTotalAreaMm2: number,
  slabCostPerUnit: number
): number {
  if (slabTotalAreaMm2 <= 0 || slabCostPerUnit <= 0) return 0;
  return (wasteAreaMm2 / slabTotalAreaMm2) * slabCostPerUnit;
}

export function computeJobCost(input: JobCostInput): JobCostBreakdown {
  const { parts, slabs, slab_usage, project } = input;

  const slabByLayoutId = new Map(slabs.map((s) => [s.layout_slab_id, s]));
  const usageByLayoutId = new Map(slab_usage.map((u) => [u.layout_slab_id, u]));

  const partAreas = parts.map((p) => ({
    part: p,
    area: computePartAreaMm2(p),
  }));
  const totalPartArea = partAreas.reduce((sum, p) => sum + p.area, 0);

  const slabBreakdown: SlabCostBreakdown[] = [];
  let totalMaterialCost = 0;
  let totalWasteArea = 0;
  let totalWasteValue = 0;
  let totalUsedArea = 0;

  const consumedLayoutIds = new Set<string>();
  slab_usage.forEach((usage) => {
    if (usage.used_area_mm2 > 0) consumedLayoutIds.add(usage.layout_slab_id);
  });
  if (consumedLayoutIds.size === 0) {
    slab_usage.forEach((usage) => consumedLayoutIds.add(usage.layout_slab_id));
  }

  consumedLayoutIds.forEach((layoutId) => {
    const slab = slabByLayoutId.get(layoutId);
    const usage = usageByLayoutId.get(layoutId);
    if (!slab || !usage) return;

    const cost = Number(slab.cost_per_unit) || 0;
    const wasteArea = Math.max(0, usage.total_area_mm2 - usage.used_area_mm2);
    const wasteVal = valueWaste(wasteArea, usage.total_area_mm2, cost);

    slabBreakdown.push({
      layout_slab_id: layoutId,
      stock_slab_id: slab.stock_slab_id,
      name: slab.name,
      material_cost: cost,
      waste_area_mm2: wasteArea,
      waste_value: wasteVal,
      waste_percentage: usage.waste_percentage,
      used_area_mm2: usage.used_area_mm2,
      total_area_mm2: usage.total_area_mm2,
    });

    totalMaterialCost += cost;
    totalWasteArea += wasteArea;
    totalWasteValue += wasteVal;
    totalUsedArea += usage.used_area_mm2;
  });

  const labourCost = Number(project.labour_cost) || 0;
  const edgeCost = Number(project.edge_cost) || 0;

  const costPerPart: PartCost[] = partAreas.map(({ part, area }) => {
    const share = totalPartArea > 0 ? area / totalPartArea : 0;
    const materialCost = totalMaterialCost * share;
    return {
      part_id: part.id,
      part_name: part.name,
      area_mm2: area,
      material_cost: materialCost,
      cost_share_pct: share * 100,
    };
  });

  return {
    total_material_cost: totalMaterialCost,
    material_used_area_mm2: totalUsedArea,
    waste_area_mm2: totalWasteArea,
    waste_value: totalWasteValue,
    labour_cost: labourCost,
    edge_cost: edgeCost,
    total_cost: totalMaterialCost + labourCost + edgeCost,
    cost_per_part: costPerPart,
    slab_breakdown: slabBreakdown,
    slabs_consumed: slabBreakdown.length,
  };
}

export function computeProfit(
  cost: JobCostBreakdown,
  sellingPrice: number,
  currency: string,
  wastePercentage: number
): ProfitSummary {
  const price = Math.max(0, sellingPrice);
  const grossProfit = price - cost.total_cost;
  const marginPct = price > 0 ? (grossProfit / price) * 100 : 0;
  const slabsConsumed = Math.max(1, cost.slabs_consumed);

  return {
    selling_price: price,
    total_cost: cost.total_cost,
    gross_profit: grossProfit,
    gross_margin_pct: marginPct,
    profit_per_slab: grossProfit / slabsConsumed,
    profit_per_project: grossProfit,
    waste_value: cost.waste_value,
    waste_percentage: wastePercentage,
    currency,
  };
}

export function computeSellingPriceFromSlabs(
  slabs: JobCostInput['slabs'],
  slabUsage: SlabUsageInput[],
  quotedPrice?: number | null
): number {
  if (quotedPrice != null && quotedPrice > 0) return quotedPrice;

  const usedLayoutIds = new Set(slabUsage.filter((u) => u.used_area_mm2 > 0).map((u) => u.layout_slab_id));
  const idsToBill = usedLayoutIds.size > 0 ? usedLayoutIds : new Set(slabUsage.map((u) => u.layout_slab_id));

  return slabs
    .filter((s) => idsToBill.has(s.layout_slab_id))
    .reduce((sum, s) => sum + (Number(s.charge_per_unit) || 0), 0);
}

export function mm2ToM2(mm2: number): number {
  return mm2 / MM2_TO_M2;
}
