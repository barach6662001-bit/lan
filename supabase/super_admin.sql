-- =====================================================================
-- LAN / ЛАН — Super Admin Control Layer (B2B Closed Multi-Tenant Model)
-- Run this in Supabase SQL Editor.
-- IMPORTANT: Replace 'YOUR_ADMIN_EMAIL@EXAMPLE.COM' at the bottom with
-- your actual email before clicking Run!
-- =====================================================================

-- 1. PLATFORM SUPER ADMINS TABLE
CREATE TABLE IF NOT EXISTS public.platform_admins (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_read_self" ON public.platform_admins;
CREATE POLICY "platform_admins_read_self" ON public.platform_admins
  FOR SELECT USING (lower(email) = lower(COALESCE(auth.jwt() ->> 'email', '')));

-- 2. SUPER ADMIN CHECK FUNCTION (uses JWT email, no auth.users permission issues)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins
    WHERE lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );
$$;

-- 3. EXTEND TENANTS TABLE WITH ADMIN CONTROLS (STATUS, HECTARE LIMIT, MODULES, NOTES)
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS max_hectares numeric(12,2) NOT NULL DEFAULT 5000,
  ADD COLUMN IF NOT EXISTS enabled_modules jsonb NOT NULL DEFAULT '{"fields":true,"operations":true,"harvest":true,"fleet":true,"sync":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS admin_notes text;

-- 4. UPDATE TENANT ACCESS FUNCTION:
--    - Super Admin can access & control ALL enterprises (even suspended ones)
--    - Regular users can ONLY access enterprises they belong to AND that are active
CREATE OR REPLACE FUNCTION public.is_tenant_member(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tenant_members tm
      JOIN public.tenants t ON t.id = tm.tenant_id
      WHERE tm.tenant_id = p_tenant_id
        AND tm.user_id = auth.uid()
        AND t.is_active = true
    );
$$;

-- 5. LOCK DOWN ENTERPRISE CREATION: ONLY SUPER ADMIN CAN CREATE ENTERPRISES
CREATE OR REPLACE FUNCTION public.create_tenant_with_owner(p_name text, p_edrpou text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_email text;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only the platform administrator can create new enterprises.';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.tenants (name, edrpou, created_by)
  VALUES (p_name, p_edrpou, auth.uid())
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (v_tenant_id, v_email, 'Super Admin created enterprise: ' || p_name);

  RETURN v_tenant_id;
END;
$$;

-- 6. ALLOW SUPER ADMIN OR ENTERPRISE OWNER TO MANAGE MEMBERS
CREATE OR REPLACE FUNCTION public.invite_tenant_member(
  p_tenant_id uuid,
  p_email text,
  p_role public.agro_role
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_caller_role public.agro_role;
  v_target_uid uuid;
  v_caller_email text;
BEGIN
  SELECT role INTO v_caller_role
  FROM public.tenant_members
  WHERE tenant_id = p_tenant_id AND user_id = auth.uid();

  IF NOT public.is_super_admin() AND v_caller_role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only platform administrator or enterprise owner can manage team members';
  END IF;

  SELECT id INTO v_target_uid FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF v_target_uid IS NULL THEN
    RAISE EXCEPTION 'User with this email does not exist yet.';
  END IF;

  SELECT email INTO v_caller_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.tenant_members (tenant_id, user_id, user_email, role)
  VALUES (p_tenant_id, v_target_uid, lower(trim(p_email)), p_role)
  ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role, user_email = EXCLUDED.user_email;

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (p_tenant_id, v_caller_email, 'Assigned member ' || lower(trim(p_email)) || ' as ' || p_role::text);

  RETURN 'OK';
END;
$$;

-- 7. UPDATE TENANTS RLS POLICIES
DROP POLICY IF EXISTS "tenants_select_member" ON public.tenants;
CREATE POLICY "tenants_select_member" ON public.tenants
  FOR SELECT USING (
    public.is_super_admin()
    OR (public.is_tenant_member(id) AND is_active = true)
  );

DROP POLICY IF EXISTS "tenants_super_admin_all" ON public.tenants;
CREATE POLICY "tenants_super_admin_all" ON public.tenants
  FOR ALL USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- =====================================================================
-- 8. REGISTER YOUR SUPER ADMIN EMAIL BELOW (CHANGE TO YOUR REAL EMAIL!)
-- =====================================================================
INSERT INTO public.platform_admins (email)
VALUES ('YOUR_ADMIN_EMAIL@EXAMPLE.COM')
ON CONFLICT (email) DO NOTHING;
