-- Profit Before Cutting: Phase 0 foundation
-- pricing_settings, project commercial fields, project_status alignment

-- Extend project_status enum
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'optimized';
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'cutting';
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'archived';

-- Offcut status enum (used in phase 2, defined here for single migration chain)
DO $$ BEGIN
  CREATE TYPE public.offcut_status AS ENUM ('available', 'reserved', 'used', 'scrapped');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.grain_direction AS ENUM ('horizontal', 'vertical', 'none');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Project commercial fields
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS target_margin_pct NUMERIC DEFAULT 30;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS labour_cost NUMERIC DEFAULT 0;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS edge_cost NUMERIC DEFAULT 0;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS quoted_price NUMERIC;

-- Org-level pricing thresholds (single row per org; org_id nullable for single-tenant)
CREATE TABLE IF NOT EXISTS public.pricing_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID,
  target_margin_pct NUMERIC NOT NULL DEFAULT 30,
  max_waste_value NUMERIC NOT NULL DEFAULT 1000,
  max_waste_pct NUMERIC NOT NULL DEFAULT 25,
  offcut_writedown_factor NUMERIC NOT NULL DEFAULT 0.5,
  currency TEXT NOT NULL DEFAULT 'ZAR',
  balance_weight_profit NUMERIC NOT NULL DEFAULT 0.4,
  balance_weight_waste NUMERIC NOT NULL DEFAULT 0.3,
  balance_weight_cost NUMERIC NOT NULL DEFAULT 0.2,
  balance_weight_offcut NUMERIC NOT NULL DEFAULT 0.1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Job layouts (persist optimization + profit snapshot)
CREATE TABLE IF NOT EXISTS public.job_layouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  layout_data JSONB NOT NULL DEFAULT '{}',
  waste_percentage NUMERIC NOT NULL DEFAULT 0,
  waste_value NUMERIC NOT NULL DEFAULT 0,
  material_cost NUMERIC NOT NULL DEFAULT 0,
  selling_price NUMERIC NOT NULL DEFAULT 0,
  gross_profit NUMERIC NOT NULL DEFAULT 0,
  gross_margin_pct NUMERIC NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  is_current BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Job cost snapshots (quote + completion audit)
CREATE TABLE IF NOT EXISTS public.job_cost_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  snapshot_type TEXT NOT NULL CHECK (snapshot_type IN ('quote', 'completion')),
  material_cost NUMERIC NOT NULL DEFAULT 0,
  waste_value NUMERIC NOT NULL DEFAULT 0,
  labour_cost NUMERIC NOT NULL DEFAULT 0,
  edge_cost NUMERIC NOT NULL DEFAULT 0,
  selling_price NUMERIC NOT NULL DEFAULT 0,
  gross_profit NUMERIC NOT NULL DEFAULT 0,
  gross_margin_pct NUMERIC NOT NULL DEFAULT 0,
  layout_id UUID REFERENCES public.job_layouts(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Offcut intelligence columns
ALTER TABLE public.off_cuts ADD COLUMN IF NOT EXISTS status public.offcut_status NOT NULL DEFAULT 'available';
ALTER TABLE public.off_cuts ADD COLUMN IF NOT EXISTS source_project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL;
ALTER TABLE public.off_cuts ADD COLUMN IF NOT EXISTS estimated_value NUMERIC DEFAULT 0;
ALTER TABLE public.off_cuts ADD COLUMN IF NOT EXISTS grain_direction public.grain_direction DEFAULT 'none';
ALTER TABLE public.off_cuts ADD COLUMN IF NOT EXISTS reserved_quantity INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.offcut_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  off_cut_id UUID NOT NULL REFERENCES public.off_cuts(id) ON DELETE CASCADE,
  part_id UUID REFERENCES public.parts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.stock_slabs ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;

-- RLS
ALTER TABLE public.pricing_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_layouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_cost_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offcut_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Registered users can view pricing settings" ON public.pricing_settings;
CREATE POLICY "Registered users can view pricing settings"
  ON public.pricing_settings FOR SELECT TO authenticated
  USING (public.is_registered_user(auth.uid()));

DROP POLICY IF EXISTS "Admins and managers can manage pricing settings" ON public.pricing_settings;
CREATE POLICY "Admins and managers can manage pricing settings"
  ON public.pricing_settings FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

DROP POLICY IF EXISTS "Registered users can view job layouts" ON public.job_layouts;
CREATE POLICY "Registered users can view job layouts"
  ON public.job_layouts FOR SELECT TO authenticated
  USING (public.is_registered_user(auth.uid()));

DROP POLICY IF EXISTS "Registered users can manage job layouts" ON public.job_layouts;
CREATE POLICY "Registered users can manage job layouts"
  ON public.job_layouts FOR ALL TO authenticated
  USING (public.is_registered_user(auth.uid()))
  WITH CHECK (public.is_registered_user(auth.uid()));

DROP POLICY IF EXISTS "Registered users can view job cost snapshots" ON public.job_cost_snapshots;
CREATE POLICY "Registered users can view job cost snapshots"
  ON public.job_cost_snapshots FOR SELECT TO authenticated
  USING (public.is_registered_user(auth.uid()));

DROP POLICY IF EXISTS "Registered users can manage job cost snapshots" ON public.job_cost_snapshots;
CREATE POLICY "Registered users can manage job cost snapshots"
  ON public.job_cost_snapshots FOR ALL TO authenticated
  USING (public.is_registered_user(auth.uid()))
  WITH CHECK (public.is_registered_user(auth.uid()));

DROP POLICY IF EXISTS "Registered users can view offcut reservations" ON public.offcut_reservations;
CREATE POLICY "Registered users can view offcut reservations"
  ON public.offcut_reservations FOR SELECT TO authenticated
  USING (public.is_registered_user(auth.uid()));

DROP POLICY IF EXISTS "Registered users can manage offcut reservations" ON public.offcut_reservations;
CREATE POLICY "Registered users can manage offcut reservations"
  ON public.offcut_reservations FOR ALL TO authenticated
  USING (public.is_registered_user(auth.uid()))
  WITH CHECK (public.is_registered_user(auth.uid()));

-- Triggers
DROP TRIGGER IF EXISTS update_pricing_settings_updated_at ON public.pricing_settings;
CREATE TRIGGER update_pricing_settings_updated_at
  BEFORE UPDATE ON public.pricing_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_job_layouts_project_id ON public.job_layouts(project_id);
CREATE INDEX IF NOT EXISTS idx_job_layouts_is_current ON public.job_layouts(project_id, is_current);
CREATE INDEX IF NOT EXISTS idx_job_cost_snapshots_project_id ON public.job_cost_snapshots(project_id);
CREATE INDEX IF NOT EXISTS idx_job_cost_snapshots_created_at ON public.job_cost_snapshots(created_at);
CREATE INDEX IF NOT EXISTS idx_offcut_reservations_project_id ON public.offcut_reservations(project_id);
CREATE INDEX IF NOT EXISTS idx_off_cuts_status ON public.off_cuts(status);

-- Seed default pricing settings if empty
INSERT INTO public.pricing_settings (organization_id)
SELECT NULL
WHERE NOT EXISTS (SELECT 1 FROM public.pricing_settings LIMIT 1);

-- Offcut reservation RPCs (mirror slab pattern)
CREATE OR REPLACE FUNCTION public.reserve_offcut_for_layout(
  p_project_id UUID,
  p_off_cut_id UUID,
  p_part_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_qty INTEGER;
  v_reserved INTEGER;
BEGIN
  IF p_project_id IS NULL OR p_off_cut_id IS NULL THEN
    RAISE EXCEPTION 'project_id and off_cut_id are required';
  END IF;

  SELECT quantity, reserved_quantity
    INTO v_qty, v_reserved
  FROM public.off_cuts
  WHERE id = p_off_cut_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Off-cut % not found', p_off_cut_id;
  END IF;

  IF v_reserved + 1 > v_qty THEN
    RAISE EXCEPTION 'Off-cut not available';
  END IF;

  UPDATE public.off_cuts
  SET reserved_quantity = reserved_quantity + 1,
      status = 'reserved'
  WHERE id = p_off_cut_id;

  INSERT INTO public.offcut_reservations (project_id, off_cut_id, part_id)
  VALUES (p_project_id, p_off_cut_id, p_part_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.release_offcut_from_layout(
  p_project_id UUID,
  p_off_cut_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_project_id IS NULL OR p_off_cut_id IS NULL THEN
    RAISE EXCEPTION 'project_id and off_cut_id are required';
  END IF;

  DELETE FROM public.offcut_reservations
  WHERE project_id = p_project_id AND off_cut_id = p_off_cut_id
  RETURNING id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No reservation for project % and off-cut %', p_project_id, p_off_cut_id;
  END IF;

  UPDATE public.off_cuts
  SET reserved_quantity = GREATEST(0, reserved_quantity - 1),
      status = CASE WHEN GREATEST(0, reserved_quantity - 1) = 0 THEN 'available'::public.offcut_status ELSE status END
  WHERE id = p_off_cut_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reserve_offcut_for_layout(UUID, UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_offcut_from_layout(UUID, UUID) TO authenticated;
