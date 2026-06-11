import { useDashboardMetrics } from '@/state';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { FileText, TrendingUp, AlertTriangle, Scissors } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

function formatZAR(value: number) {
  return `R${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function Reports() {
  const { data: metrics, isLoading } = useDashboardMetrics();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  const m = metrics ?? {
    profit_in_production: 0,
    average_margin_pct: 0,
    recoverable_offcut_value: 0,
    monthly_waste_value: 0,
    weak_margin_jobs: [],
    underused_slabs: [],
    monthly_waste_trend: [],
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="w-6 h-6" />
          Reports
        </h1>
        <p className="text-muted-foreground">Waste value, margin trends, and recovered offcut value.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Monthly Waste Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">{formatZAR(m.monthly_waste_value)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Average Margin
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{m.average_margin_pct.toFixed(1)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Scissors className="w-4 h-4" />
              Recoverable Offcuts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-primary">{formatZAR(m.recoverable_offcut_value)}</p>
          </CardContent>
        </Card>
      </div>

      {m.monthly_waste_trend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Waste Value Trend</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.monthly_waste_trend}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => formatZAR(v)} />
                <Bar dataKey="waste_value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-warning" />
            Weak-Margin Jobs
          </CardTitle>
        </CardHeader>
        <CardContent>
          {m.weak_margin_jobs.length === 0 ? (
            <p className="text-muted-foreground text-sm">No jobs below target margin.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Margin</TableHead>
                  <TableHead>Profit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {m.weak_margin_jobs.map((job) => (
                  <TableRow key={job.project_id}>
                    <TableCell>{job.project_name}</TableCell>
                    <TableCell>{job.client_name ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">{job.margin_pct.toFixed(1)}%</Badge>
                    </TableCell>
                    <TableCell>{formatZAR(job.profit)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
