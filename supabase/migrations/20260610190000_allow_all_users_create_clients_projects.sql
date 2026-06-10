-- Allow all registered users (including operators) to create clients and projects.
-- Existing admin/manager management policies remain; PostgreSQL RLS combines
-- permissive policies with OR, so this only widens INSERT access.

-- Clients: any registered user can create
DROP POLICY IF EXISTS "Registered users can create clients" ON public.clients;
CREATE POLICY "Registered users can create clients"
  ON public.clients FOR INSERT
  TO authenticated
  WITH CHECK (public.is_registered_user(auth.uid()));

-- Projects: any registered user can create
DROP POLICY IF EXISTS "Registered users can create projects" ON public.projects;
CREATE POLICY "Registered users can create projects"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (public.is_registered_user(auth.uid()));
