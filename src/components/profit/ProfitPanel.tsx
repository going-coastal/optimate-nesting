import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { JobCostBreakdown, ProfitSummary } from '@/types/pricing';
import { TrendingUp, TrendingDown, DollarSign, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProfitPanelProps {
  cost: JobCostBreakdown;
  profit: ProfitSummary;
  targetMarginPct?: number;
}

function formatMoney(value: number, currency: string) {
  const symbol = currency === 'ZAR' ? 'R' : currency;
  return `${symbol}${value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export function ProfitPanel({ cost, profit, targetMarginPct = 30 }: ProfitPanelProps) {
  const marginOk = profit.gross_margin_pct >= targetMarginPct;

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-primary" />
          Profit Before Cutting
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Material Cost</p>
            <p className="font-semibold">{formatMoney(cost.total_material_cost, profit.currency)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Waste Value</p>
            <p className="font-semibold text-destructive flex items-center gap-1">
              <Trash2 className="w-3 h-3" />
              {formatMoney(cost.waste_value, profit.currency)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Selling Price</p>
            <p className="font-semibold">{formatMoney(profit.selling_price, profit.currency)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Gross Profit</p>
            <p className={cn('font-semibold flex items-center gap-1', profit.gross_profit >= 0 ? 'text-green-500' : 'text-destructive')}>
              {profit.gross_profit >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {formatMoney(profit.gross_profit, profit.currency)}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border">
          <span className="text-xs text-muted-foreground">Gross Margin</span>
          <Badge variant={marginOk ? 'default' : 'destructive'}>
            {profit.gross_margin_pct.toFixed(1)}%
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <span>Profit / slab: {formatMoney(profit.profit_per_slab, profit.currency)}</span>
          <span>Waste: {profit.waste_percentage.toFixed(1)}%</span>
        </div>
      </CardContent>
    </Card>
  );
}
