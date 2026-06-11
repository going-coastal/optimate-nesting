import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { MaterialRecommendation } from '@/types/pricing';
import { Sparkles } from 'lucide-react';

const STRATEGY_LABELS: Record<string, string> = {
  cheapest: 'Cheapest',
  highest_profit: 'Highest Profit',
  lowest_waste: 'Lowest Waste',
  balanced: 'Best Balance',
};

interface MaterialRecommendationCardsProps {
  recommendations: MaterialRecommendation[];
  currency?: string;
}

export function MaterialRecommendationCards({
  recommendations,
  currency = 'ZAR',
}: MaterialRecommendationCardsProps) {
  if (recommendations.length === 0) return null;

  const symbol = currency === 'ZAR' ? 'R' : currency;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          Material Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {recommendations.map((rec) => (
          <div key={rec.strategy} className="rounded-lg border border-border p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium text-sm">{rec.candidate.label}</span>
              <Badge variant="outline">{STRATEGY_LABELS[rec.strategy] ?? rec.strategy}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Cost {symbol}{rec.candidate.total_material_cost.toFixed(0)} · Margin {rec.candidate.gross_margin_pct.toFixed(1)}% · Waste {symbol}{rec.candidate.waste_value.toFixed(0)}
            </p>
            {rec.candidate.reasons.slice(0, 2).map((reason) => (
              <p key={reason} className="text-xs text-muted-foreground">• {reason}</p>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
