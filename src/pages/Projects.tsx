import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProjects } from '@/hooks/useProjects';
import { useClients } from '@/hooks/useClients';
import { useProject, useProjectParts } from '@/state';
import { useMaterialRecommendation } from '@/state';
import { useJobLayouts } from '@/state';
import { useJobCostSnapshots } from '@/state';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, FolderKanban, ArrowRight, Grid3X3, FileText } from 'lucide-react';
import { MaterialRecommendationCards } from '@/components/profit/MaterialRecommendationCards';
import { ProfitPanel } from '@/components/profit/ProfitPanel';
import { QuoteDocumentView } from '@/components/profit/QuoteDocument';
import { CompanyProfileDialog } from '@/components/profit/CompanyProfileDialog';
import { useProjectQuote } from '@/state';
import type { NestingPart } from '@/lib/nesting-types';
import { Printer } from 'lucide-react';

function ProjectDetail({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const { data: project } = useProject(projectId);
  const { data: partsData } = useProjectParts(projectId);
  const { currentLayout } = useJobLayouts(projectId);
  const { createSnapshot } = useJobCostSnapshots(projectId);
  const { updateProject } = useProjects();

  const parts: NestingPart[] = (partsData ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    width: p.width_mm,
    height: p.length_mm,
    shapeType: p.shape_type,
    shapeData: p.shape_data as NestingPart['shapeData'],
    allowRotation: p.allow_rotation,
    isLocked: p.is_locked,
  }));

  const { recommendations } = useMaterialRecommendation(projectId, parts);

  const projForQuote = project as
    | (typeof project & { labour_cost?: number; edge_cost?: number; room_location?: string | null })
    | undefined;
  const quote = useProjectQuote(
    project && currentLayout
      ? {
          projectId,
          clientName: (project as { clients?: { name: string } }).clients?.name ?? 'Client',
          projectName: project.name,
          roomLocation: projForQuote?.room_location ?? null,
          stoneName: null,
          sellingPrice: Number(currentLayout.selling_price),
          materialCost: Number(currentLayout.material_cost),
          labourCost: Number(projForQuote?.labour_cost) || 0,
          edgeCost: Number(projForQuote?.edge_cost) || 0,
        }
      : null,
  );

  const [commercial, setCommercial] = useState({
    quoted_price: '',
    labour_cost: '',
    edge_cost: '',
    target_margin_pct: '',
  });

  const handleSaveCommercial = async () => {
    await updateProject.mutateAsync({
      id: projectId,
      quoted_price: commercial.quoted_price ? Number(commercial.quoted_price) : null,
      labour_cost: commercial.labour_cost ? Number(commercial.labour_cost) : 0,
      edge_cost: commercial.edge_cost ? Number(commercial.edge_cost) : 0,
      target_margin_pct: commercial.target_margin_pct ? Number(commercial.target_margin_pct) : null,
    } as Parameters<typeof updateProject.mutateAsync>[0]);
  };

  const handleSaveQuote = async () => {
    if (!currentLayout) return;
    await createSnapshot.mutateAsync({
      projectId,
      snapshotType: 'quote',
      materialCost: Number(currentLayout.material_cost),
      wasteValue: Number(currentLayout.waste_value),
      labourCost: Number((project as { labour_cost?: number })?.labour_cost) || 0,
      edgeCost: Number((project as { edge_cost?: number })?.edge_cost) || 0,
      sellingPrice: Number(currentLayout.selling_price),
      grossProfit: Number(currentLayout.gross_profit),
      grossMarginPct: Number(currentLayout.gross_margin_pct),
      layoutId: currentLayout.id,
    });
  };

  if (!project) return null;

  const proj = project as typeof project & {
    labour_cost?: number;
    edge_cost?: number;
    quoted_price?: number;
    target_margin_pct?: number;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{project.name}</CardTitle>
            <CardDescription>
              {(project as { clients?: { name: string } }).clients?.name ?? 'No client'} · {project.status}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate(`/optimizer?projectId=${projectId}`)}>
              <Grid3X3 className="w-4 h-4 mr-2" />
              Optimize
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="costing">
          <TabsList>
            <TabsTrigger value="costing">Costing</TabsTrigger>
            <TabsTrigger value="profit">Profit Analysis</TabsTrigger>
            <TabsTrigger value="material">Material</TabsTrigger>
          </TabsList>

          <TabsContent value="costing" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4 max-w-lg">
              <div>
                <Label>Quoted Price</Label>
                <Input
                  type="number"
                  placeholder={String(proj.quoted_price ?? '')}
                  value={commercial.quoted_price}
                  onChange={(e) => setCommercial({ ...commercial, quoted_price: e.target.value })}
                />
              </div>
              <div>
                <Label>Labour Cost</Label>
                <Input
                  type="number"
                  placeholder={String(proj.labour_cost ?? 0)}
                  value={commercial.labour_cost}
                  onChange={(e) => setCommercial({ ...commercial, labour_cost: e.target.value })}
                />
              </div>
              <div>
                <Label>Edge Cost</Label>
                <Input
                  type="number"
                  placeholder={String(proj.edge_cost ?? 0)}
                  value={commercial.edge_cost}
                  onChange={(e) => setCommercial({ ...commercial, edge_cost: e.target.value })}
                />
              </div>
              <div>
                <Label>Target Margin %</Label>
                <Input
                  type="number"
                  placeholder={String(proj.target_margin_pct ?? 30)}
                  value={commercial.target_margin_pct}
                  onChange={(e) => setCommercial({ ...commercial, target_margin_pct: e.target.value })}
                />
              </div>
            </div>
            <Button onClick={handleSaveCommercial} disabled={updateProject.isPending}>
              Save Costing Inputs
            </Button>
            {currentLayout && (
              <div className="pt-4 border-t">
                <p className="text-sm text-muted-foreground mb-2">Latest saved layout costing</p>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>Material: R{Number(currentLayout.material_cost).toFixed(0)}</div>
                  <div>Waste: R{Number(currentLayout.waste_value).toFixed(0)}</div>
                  <div>Margin: {Number(currentLayout.gross_margin_pct).toFixed(1)}%</div>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="profit" className="space-y-4 mt-4">
            {currentLayout ? (
              <>
                <ProfitPanel
                  cost={{
                    total_material_cost: Number(currentLayout.material_cost),
                    material_used_area_mm2: 0,
                    waste_area_mm2: 0,
                    waste_value: Number(currentLayout.waste_value),
                    labour_cost: Number(proj.labour_cost) || 0,
                    edge_cost: Number(proj.edge_cost) || 0,
                    total_cost:
                      Number(currentLayout.material_cost) +
                      (Number(proj.labour_cost) || 0) +
                      (Number(proj.edge_cost) || 0),
                    cost_per_part: [],
                    slab_breakdown: [],
                    slabs_consumed: 1,
                  }}
                  profit={{
                    selling_price: Number(currentLayout.selling_price),
                    total_cost:
                      Number(currentLayout.material_cost) +
                      (Number(proj.labour_cost) || 0) +
                      (Number(proj.edge_cost) || 0),
                    gross_profit: Number(currentLayout.gross_profit),
                    gross_margin_pct: Number(currentLayout.gross_margin_pct),
                    profit_per_slab: Number(currentLayout.gross_profit),
                    profit_per_project: Number(currentLayout.gross_profit),
                    waste_value: Number(currentLayout.waste_value),
                    waste_percentage: Number(currentLayout.waste_percentage),
                    currency: 'ZAR',
                  }}
                  targetMarginPct={proj.target_margin_pct ?? 30}
                />
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <Button onClick={handleSaveQuote} disabled={createSnapshot.isPending}>
                    <FileText className="w-4 h-4 mr-2" />
                    Save Quote Snapshot
                  </Button>
                  <CompanyProfileDialog />
                  <Button variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="w-4 h-4 mr-2" />
                    Print / Save PDF
                  </Button>
                </div>
                {quote && <QuoteDocumentView doc={quote} />}
              </>
            ) : (
              <p className="text-muted-foreground">
                Run optimization and save a layout to see profit analysis.
              </p>
            )}
          </TabsContent>

          <TabsContent value="material" className="mt-4">
            <MaterialRecommendationCards recommendations={recommendations} />
            {parts.length === 0 && (
              <p className="text-muted-foreground mt-4">Add parts in the optimizer to get recommendations.</p>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

export default function Projects() {
  const { projects, isLoading, createProject } = useProjects();
  const { clients } = useClients();
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', client_id: '', room_location: '', description: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_id) return;
    const created = await createProject.mutateAsync({
      name: form.name,
      client_id: form.client_id,
      room_location: form.room_location || null,
      description: form.description || null,
      status: 'draft',
    });
    setOpen(false);
    setSelectedId(created.id);
    setForm({ name: '', client_id: '', room_location: '', description: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-muted-foreground">Jobs with costing, profit analysis, and material recommendations.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button disabled={clients.length === 0}>
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Project</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Name *</Label>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <Label>Client *</Label>
                <Select value={form.client_id} onValueChange={(v) => setForm({ ...form, client_id: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Room / Location</Label>
                <Input value={form.room_location} onChange={(e) => setForm({ ...form, room_location: e.target.value })} />
              </div>
              <Button type="submit" disabled={createProject.isPending || !form.client_id} className="w-full">
                Create Project
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {clients.length === 0 && (
        <Card className="border-warning/50">
          <CardContent className="pt-6">
            <p className="text-muted-foreground mb-2">Create a client before adding projects.</p>
            <Button asChild variant="outline" size="sm">
              <Link to="/clients">Add Client</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="w-5 h-5" />
              All Projects
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : projects.length === 0 ? (
              <p className="text-muted-foreground">No projects yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {projects.map((p) => (
                    <TableRow
                      key={p.id}
                      className={selectedId === p.id ? 'bg-muted/50' : 'cursor-pointer'}
                      onClick={() => setSelectedId(p.id)}
                    >
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{p.clients?.name ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">{p.status.replace('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell>
                        <Button asChild variant="ghost" size="sm" onClick={(e) => e.stopPropagation()}>
                          <Link to={`/optimizer?projectId=${p.id}`}>
                            <ArrowRight className="w-4 h-4" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {selectedId && (
          <ProjectDetail projectId={selectedId} />
        )}
      </div>
    </div>
  );
}
