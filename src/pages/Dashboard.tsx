import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useDashboardMetrics } from '@/state';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Package,
  Users,
  FolderKanban,
  Scissors,
  ArrowRight,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Lightbulb,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

function formatZAR(value: number) {
  return `R${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function Dashboard() {
  const { user, roles, isAdmin, isManager } = useAuth();
  const { data: metrics, isLoading } = useDashboardMetrics();

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin':
        return 'default';
      case 'manager':
        return 'secondary';
      default:
        return 'outline';
    }
  };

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
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            Welcome back, {user?.user_metadata?.full_name || 'User'}
          </h1>
          <p className="text-muted-foreground mt-1">
            Profit before cutting — your fabrication operations at a glance
          </p>
        </div>
        <div className="flex gap-2">
          {roles.map((role) => (
            <Badge key={role} variant={getRoleBadgeVariant(role)} className="capitalize">
              {role}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-primary/30">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Profit in Production</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold text-primary">{formatZAR(m.profit_in_production)}</div>
                <p className="text-xs text-muted-foreground">Active jobs gross profit</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Margin</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <>
                <div className="text-2xl font-bold">{m.average_margin_pct.toFixed(1)}%</div>
                <p className="text-xs text-muted-foreground">Across active layouts</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recoverable Offcuts</CardTitle>
            <Scissors className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold">{formatZAR(m.recoverable_offcut_value)}</div>
                <p className="text-xs text-muted-foreground">Available remnant value</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Waste This Month</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-24" />
            ) : (
              <>
                <div className="text-2xl font-bold text-destructive">{formatZAR(m.monthly_waste_value)}</div>
                <p className="text-xs text-muted-foreground">Monetary waste generated</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warning" />
              Weak-Margin Jobs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-24" />
            ) : m.weak_margin_jobs.length === 0 ? (
              <p className="text-sm text-muted-foreground">All active jobs meet margin targets.</p>
            ) : (
              <ul className="space-y-2">
                {m.weak_margin_jobs.slice(0, 5).map((job) => (
                  <li key={job.project_id} className="flex justify-between text-sm">
                    <span>{job.project_name}</span>
                    <Badge variant="destructive">{job.margin_pct.toFixed(1)}%</Badge>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="link" className="px-0 mt-2">
              <Link to="/reports">View all reports</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Package className="w-4 h-4" />
              Underused Slabs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-24" />
            ) : m.underused_slabs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No significantly underused stock.</p>
            ) : (
              <ul className="space-y-2">
                {m.underused_slabs.slice(0, 5).map((s) => (
                  <li key={s.slab_id} className="flex justify-between text-sm">
                    <span>{s.stone_name}</span>
                    <span className="text-muted-foreground">{s.available} available</span>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="link" className="px-0 mt-2">
              <Link to="/inventory/slabs">View inventory</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {m.monthly_waste_trend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Monthly Waste Value</CardTitle>
          </CardHeader>
          <CardContent className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.monthly_waste_trend}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => formatZAR(v)} />
                <Bar dataKey="waste_value" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="hover:border-primary transition-colors">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-primary" />
              Projects
            </CardTitle>
            <CardDescription>Costing, profit analysis, and material recommendations</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link to="/projects">
                View Projects
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:border-primary transition-colors">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" />
              Inventory
            </CardTitle>
            <CardDescription>Stock slabs and off-cuts</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link to="/inventory/slabs">
                View Inventory
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="hover:border-primary transition-colors">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-primary" />
              Optimizer
            </CardTitle>
            <CardDescription>Layout with profit before cutting</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="w-full">
              <Link to="/optimizer">
                Open Optimizer
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="border-warning/50 bg-warning/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-warning">
            <AlertTriangle className="h-5 w-5" />
            Getting Started
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Add slab inventory with cost and charge prices, create clients and projects, then optimize layouts.
            StoneNest shows material cost, waste value, and margin before you commit to cutting.
          </p>
          {(isAdmin || isManager) && (
            <div className="mt-4 flex gap-2">
              <Button asChild size="sm">
                <Link to="/inventory/slabs">Add Slabs</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link to="/clients">Add Client</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
