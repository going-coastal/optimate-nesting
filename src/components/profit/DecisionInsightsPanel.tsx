import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { DecisionInsight } from '@/types/pricing';
import { Lightbulb, AlertTriangle, Info } from 'lucide-react';

interface DecisionInsightsPanelProps {
  insights: DecisionInsight[];
}

const ICONS = {
  critical: AlertTriangle,
  warning: AlertTriangle,
  info: Info,
};

export function DecisionInsightsPanel({ insights }: DecisionInsightsPanelProps) {
  if (insights.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-primary" />
          Decision Insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {insights.slice(0, 5).map((insight, i) => {
          const Icon = ICONS[insight.severity] ?? Info;
          return (
            <Alert
              key={`${insight.type}-${i}`}
              variant={insight.severity === 'critical' ? 'destructive' : 'default'}
              className="py-2"
            >
              <Icon className="h-4 w-4" />
              <AlertDescription className="text-xs">{insight.message}</AlertDescription>
            </Alert>
          );
        })}
      </CardContent>
    </Card>
  );
}
