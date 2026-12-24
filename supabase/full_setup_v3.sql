-- =====================================================================
-- LAN OS v3.0 — COMPLETE IDEMPOTENT DATABASE SCHEMA & SUPER ADMIN LAYER
-- Safe to run on BOTH a brand new Supabase project AND an existing one.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ROLE ENUM
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'agro_role') THEN
    CREATE TYPE public.agro_role AS ENUM ('owner', 'agronomist', 'cfo', 'storekeeper', 'fleet_manager');
  END IF;
END $$;

-- 2. PLATFORM SUPER ADMINS
CREATE TABLE IF NOT EXISTS public.platform_admins (
  email text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_read_self" ON public.platform_admins;
CREATE POLICY "platform_admins_read_self" ON public.platform_admins
  FOR SELECT USING (lower(email) = lower(COALESCE(auth.jwt() ->> 'email', '')));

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

-- 3. TENANTS (ENTERPRISES)
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  edrpou text,
  created_by uuid,
  is_active boolean NOT NULL DEFAULT true,
  max_hectares numeric(12,2) NOT NULL DEFAULT 5000,
  enabled_modules jsonb NOT NULL DEFAULT '{"fields":true,"operations":true,"harvest":true,"fleet":true,"sync":true}'::jsonb,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS max_hectares numeric(12,2) NOT NULL DEFAULT 5000,
  ADD COLUMN IF NOT EXISTS enabled_modules jsonb NOT NULL DEFAULT '{"fields":true,"operations":true,"harvest":true,"fleet":true,"sync":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS admin_notes text;

-- 4. TENANT MEMBERS
CREATE TABLE IF NOT EXISTS public.tenant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  user_email text,
  role public.agro_role NOT NULL DEFAULT 'owner',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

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

-- 5. FIELDS
CREATE TABLE IF NOT EXISTS public.fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL DEFAULT 'F-100',
  name text NOT NULL,
  crop text NOT NULL DEFAULT 'Corn',
  hybrid text,
  season_year integer NOT NULL DEFAULT 2026,
  area_ha numeric(12,2) NOT NULL DEFAULT 0,
  ndvi numeric(4,2) NOT NULL DEFAULT 0.78,
  soil_moisture numeric(5,2) NOT NULL DEFAULT 28.5,
  planned_yield_tha numeric(6,2) NOT NULL DEFAULT 8.5,
  cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  revenue_usd numeric(14,2) NOT NULL DEFAULT 0,
  geojson jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. LAND LEASES (ПАЇ)
CREATE TABLE IF NOT EXISTS public.land_leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid REFERENCES public.fields(id) ON DELETE SET NULL,
  cadastral_number text NOT NULL,
  owner_name text NOT NULL,
  area_ha numeric(10,2) NOT NULL DEFAULT 0,
  annual_rent_usd numeric(12,2) NOT NULL DEFAULT 0,
  expires_at date NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '5 years')::date,
  payment_status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. INVENTORY ITEMS (СКЛАД ТМЦ)
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sku text,
  category text NOT NULL DEFAULT 'Fertilizer',
  name text NOT NULL,
  qty numeric(14,2) NOT NULL DEFAULT 0,
  min_qty numeric(14,2) NOT NULL DEFAULT 100,
  unit text NOT NULL DEFAULT 'л',
  unit_price_usd numeric(12,4) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_items
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS min_qty numeric(14,2) NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 8. NEW IN v3: STOCK RECEIPTS (ПРИХІД НА СКЛАД)
CREATE TABLE IF NOT EXISTS public.stock_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
  qty numeric(14,2) NOT NULL DEFAULT 0,
  unit_price_usd numeric(12,4) NOT NULL DEFAULT 0,
  total_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  supplier_name text,
  invoice_number text,
  notes text,
  received_at date NOT NULL DEFAULT CURRENT_DATE,
  created_by_email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. FLEET UNITS (ТЕХНІКА)
CREATE TABLE IF NOT EXISTS public.fleet_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  machine_type text NOT NULL DEFAULT 'Tractor',
  external_tracker_id text,
  operator_name text,
  fuel_pct numeric(5,2) NOT NULL DEFAULT 75,
  fuel_norm_l_ha numeric(6,2) NOT NULL DEFAULT 12.0,
  engine_hours numeric(10,1) NOT NULL DEFAULT 1200,
  rpm integer NOT NULL DEFAULT 1650,
  status text NOT NULL DEFAULT 'Active',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. AGRO OPERATIONS
CREATE TABLE IF NOT EXISTS public.operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.fields(id) ON DELETE CASCADE,
  inventory_item_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  fleet_unit_id uuid REFERENCES public.fleet_units(id) ON DELETE SET NULL,
  op_type text NOT NULL DEFAULT 'Fertilizing',
  title text NOT NULL,
  planned_rate_ha numeric(12,3) NOT NULL DEFAULT 0,
  material_qty numeric(14,2) NOT NULL DEFAULT 0,
  fuel_liters numeric(12,2) NOT NULL DEFAULT 0,
  work_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  labor_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  total_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  operator_name text,
  status text NOT NULL DEFAULT 'Done',
  performed_at date NOT NULL DEFAULT CURRENT_DATE,
  synced_to_erp boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. HARVEST LOGS (ВАГОВА / ТТН)
CREATE TABLE IF NOT EXISTS public.harvest_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.fields(id) ON DELETE CASCADE,
  ttn_number text NOT NULL,
  truck_plate text,
  gross_kg numeric(12,2) NOT NULL DEFAULT 0,
  tare_kg numeric(12,2) NOT NULL DEFAULT 0,
  net_kg numeric(12,2) NOT NULL DEFAULT 0,
  moisture_pct numeric(5,2) NOT NULL DEFAULT 14.0,
  base_moisture_pct numeric(5,2) NOT NULL DEFAULT 14.0,
  impurity_pct numeric(5,2) NOT NULL DEFAULT 2.0,
  base_impurity_pct numeric(5,2) NOT NULL DEFAULT 2.0,
  accountable_kg numeric(12,2) NOT NULL DEFAULT 0,
  price_per_ton_usd numeric(10,2) NOT NULL DEFAULT 190,
  total_revenue_usd numeric(14,2) NOT NULL DEFAULT 0,
  buyer_name text,
  harvested_at date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. OVERHEAD EXPENSES (НЕПРЯМІ ВИТРАТИ)
CREATE TABLE IF NOT EXISTS public.overhead_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'Land Rent',
  description text NOT NULL,
  amount_usd numeric(14,2) NOT NULL DEFAULT 0,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. SCOUTING NOTES
CREATE TABLE IF NOT EXISTS public.scouting_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.fields(id) ON DELETE CASCADE,
  severity text NOT NULL DEFAULT 'OK',
  note text NOT NULL,
  lat numeric(10,6),
  lng numeric(10,6),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. SYNC LOGS & AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  system_name text NOT NULL,
  direction text NOT NULL,
  detail text NOT NULL,
  status text NOT NULL DEFAULT 'OK',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  actor_email text,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 15. NEW IN v3: SUPPORT TICKETS (ДОПОМОГА КЛІЄНТАМ)
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_email text NOT NULL,
  category text NOT NULL DEFAULT 'Question',
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'Open',
  admin_reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- TRIGGERS: AUTO-DEDUCT STOCK, AUTO-CALC P&L & WEIGHBRIDGE DSTU WEIGHT
-- =====================================================================

CREATE OR REPLACE FUNCTION public.recalculate_field_financials(p_field_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.fields f
  SET
    cost_usd = COALESCE((
      SELECT SUM(total_cost_usd) FROM public.operations
      WHERE field_id = p_field_id AND status = 'Done'
    ), 0),
    revenue_usd = COALESCE((
      SELECT SUM(total_revenue_usd) FROM public.harvest_logs
      WHERE field_id = p_field_id
    ), 0)
  WHERE f.id = p_field_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_operations_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_unit_price numeric(12,4) := 0;
  v_fuel_price numeric(12,4) := 1.35;
BEGIN
  IF NEW.inventory_item_id IS NOT NULL THEN
    SELECT COALESCE(unit_price_usd, 0) INTO v_unit_price
    FROM public.inventory_items
    WHERE id = NEW.inventory_item_id;
  END IF;

  NEW.total_cost_usd := ROUND(
    COALESCE(NEW.material_qty, 0) * v_unit_price
    + COALESCE(NEW.fuel_liters, 0) * v_fuel_price
    + COALESCE(NEW.work_cost_usd, 0)
    + COALESCE(NEW.labor_cost_usd, 0),
    2
  );

  -- Deduct inventory when newly inserted as Done OR transitioning Planned -> Done
  IF NEW.inventory_item_id IS NOT NULL AND COALESCE(NEW.material_qty, 0) > 0 THEN
    IF (TG_OP = 'INSERT' AND NEW.status = 'Done')
       OR (TG_OP = 'UPDATE' AND OLD.status <> 'Done' AND NEW.status = 'Done') THEN
      UPDATE public.inventory_items
      SET qty = GREATEST(0, qty - NEW.material_qty),
          updated_at = now()
      WHERE id = NEW.inventory_item_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS operations_before_write ON public.operations;
CREATE TRIGGER operations_before_write
  BEFORE INSERT OR UPDATE ON public.operations
  FOR EACH ROW EXECUTE FUNCTION public.trg_operations_before_write();

CREATE OR REPLACE FUNCTION public.trg_operations_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_field_financials(OLD.field_id);
  ELSE
    PERFORM public.recalculate_field_financials(NEW.field_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS operations_after_write ON public.operations;
CREATE TRIGGER operations_after_write
  AFTER INSERT OR UPDATE OR DELETE ON public.operations
  FOR EACH ROW EXECUTE FUNCTION public.trg_operations_after_write();

CREATE OR REPLACE FUNCTION public.trg_harvest_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_net numeric(12,2);
  v_moist_factor numeric(10,6);
  v_impur_factor numeric(10,6);
  v_acct numeric(12,2);
BEGIN
  v_net := GREATEST(0, COALESCE(NEW.gross_kg, 0) - COALESCE(NEW.tare_kg, 0));
  NEW.net_kg := ROUND(v_net, 2);

  v_moist_factor := CASE
    WHEN NEW.moisture_pct > NEW.base_moisture_pct AND (100 - NEW.base_moisture_pct) > 0
      THEN (100 - NEW.moisture_pct) / (100 - NEW.base_moisture_pct)
    ELSE 1
  END;

  v_impur_factor := CASE
    WHEN NEW.impurity_pct > NEW.base_impurity_pct AND (100 - NEW.base_impurity_pct) > 0
      THEN (100 - NEW.impurity_pct) / (100 - NEW.base_impurity_pct)
    ELSE 1
  END;

  v_acct := ROUND(v_net * v_moist_factor * v_impur_factor, 2);
  NEW.accountable_kg := v_acct;
  NEW.total_revenue_usd := ROUND((v_acct / 1000.0) * COALESCE(NEW.price_per_ton_usd, 0), 2);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS harvest_before_write ON public.harvest_logs;
CREATE TRIGGER harvest_before_write
  BEFORE INSERT OR UPDATE ON public.harvest_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_harvest_before_write();

CREATE OR REPLACE FUNCTION public.trg_harvest_after_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalculate_field_financials(OLD.field_id);
  ELSE
    PERFORM public.recalculate_field_financials(NEW.field_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS harvest_after_write ON public.harvest_logs;
CREATE TRIGGER harvest_after_write
  AFTER INSERT OR UPDATE OR DELETE ON public.harvest_logs
  FOR EACH ROW EXECUTE FUNCTION public.trg_harvest_after_write();

-- =====================================================================
-- RPC: RECORD STOCK RECEIPT WITH WEIGHTED AVERAGE COST RECALCULATION
-- =====================================================================
CREATE OR REPLACE FUNCTION public.record_stock_receipt(
  p_tenant_id uuid,
  p_item_id uuid,
  p_qty numeric,
  p_unit_price_usd numeric,
  p_supplier text DEFAULT NULL,
  p_invoice text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_received_at date DEFAULT CURRENT_DATE
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_old_qty numeric(14,2);
  v_old_price numeric(12,4);
  v_new_qty numeric(14,2);
  v_avg_price numeric(12,4);
  v_receipt_id uuid;
  v_item_name text;
  v_email text;
BEGIN
  IF NOT public.is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'Access denied for this enterprise';
  END IF;

  IF p_qty IS NULL OR p_qty <= 0 THEN
    RAISE EXCEPTION 'Receipt quantity must be greater than 0';
  END IF;

  SELECT qty, unit_price_usd, name INTO v_old_qty, v_old_price, v_item_name
  FROM public.inventory_items
  WHERE id = p_item_id AND tenant_id = p_tenant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory item not found';
  END IF;

  v_new_qty := COALESCE(v_old_qty, 0) + p_qty;
  IF v_new_qty > 0 THEN
    v_avg_price := ROUND(
      (COALESCE(v_old_qty, 0) * COALESCE(v_old_price, 0) + p_qty * COALESCE(p_unit_price_usd, 0)) / v_new_qty,
      4
    );
  ELSE
    v_avg_price := COALESCE(p_unit_price_usd, 0);
  END IF;

  UPDATE public.inventory_items
  SET qty = v_new_qty,
      unit_price_usd = v_avg_price,
      updated_at = now()
  WHERE id = p_item_id;

  v_email := COALESCE(auth.jwt() ->> 'email', 'system');

  INSERT INTO public.stock_receipts (
    tenant_id, inventory_item_id, qty, unit_price_usd, total_cost_usd,
    supplier_name, invoice_number, notes, received_at, created_by_email
  )
  VALUES (
    p_tenant_id, p_item_id, p_qty, COALESCE(p_unit_price_usd, 0),
    ROUND(p_qty * COALESCE(p_unit_price_usd, 0), 2),
    NULLIF(trim(COALESCE(p_supplier, '')), ''),
    NULLIF(trim(COALESCE(p_invoice, '')), ''),
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    COALESCE(p_received_at, CURRENT_DATE),
    v_email
  )
  RETURNING id INTO v_receipt_id;

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (
    p_tenant_id,
    v_email,
    'Stock receipt: +' || p_qty || ' ' || v_item_name || ' @ $' || COALESCE(p_unit_price_usd, 0)
  );

  RETURN v_receipt_id;
END;
$$;

-- =====================================================================
-- RPC: INVITE MEMBER & SEED DEMO DATA
-- =====================================================================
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
    RAISE EXCEPTION 'User not found. Ask the platform administrator to create their account first.';
  END IF;

  v_caller_email := COALESCE(auth.jwt() ->> 'email', 'admin');

  INSERT INTO public.tenant_members (tenant_id, user_id, user_email, role)
  VALUES (p_tenant_id, v_target_uid, lower(trim(p_email)), p_role)
  ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role, user_email = EXCLUDED.user_email;

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (p_tenant_id, v_caller_email, 'Assigned member ' || lower(trim(p_email)) || ' as ' || p_role::text);

  RETURN 'OK';
END;
$$;

CREATE OR REPLACE FUNCTION public.seed_demo_enterprise_data(p_tenant_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  f1 uuid; f2 uuid; f3 uuid; f4 uuid;
  i_kas uuid; i_herb uuid; i_fung uuid; i_seed uuid;
  fl1 uuid; fl2 uuid;
BEGIN
  IF NOT public.is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  -- Fields around Vinnytsia region (agricultural parcels)
  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, geojson)
  VALUES (
    p_tenant_id, 'F-101', 'Північний масив №1', 'Corn', 'Pioneer P9241', 148, 0.84, 31.2, 10.5,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.340,49.265],[28.362,49.267],[28.364,49.254],[28.342,49.252],[28.340,49.265]]]}}'::jsonb
  ) RETURNING id INTO f1;

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, geojson)
  VALUES (
    p_tenant_id, 'F-102', 'Східна ділянка №2', 'Wheat', 'Астарта Озима', 180, 0.79, 27.4, 7.2,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.366,49.268],[28.392,49.270],[28.390,49.255],[28.365,49.254],[28.366,49.268]]]}}'::jsonb
  ) RETURNING id INTO f2;

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, geojson)
  VALUES (
    p_tenant_id, 'F-103', 'Західне поле №3', 'Sunflower', 'Syngenta Суміко', 125, 0.81, 24.8, 3.6,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.341,49.249],[28.363,49.250],[28.361,49.238],[28.339,49.237],[28.341,49.249]]]}}'::jsonb
  ) RETURNING id INTO f3;

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, geojson)
  VALUES (
    p_tenant_id, 'F-104', 'Південний клин №4', 'Soy', 'Аполло', 118, 0.76, 29.0, 3.1,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.366,49.251],[28.389,49.252],[28.387,49.239],[28.364,49.238],[28.366,49.251]]]}}'::jsonb
  ) RETURNING id INTO f4;

  -- Warehouse items
  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'FERT-01', 'Fertilizer', 'КАС-32 (Добриво)', 42000, 10000, 'л', 0.42) RETURNING id INTO i_kas;

  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'CPP-02', 'CPP', 'Гербіцид Пріма Форте', 48, 60, 'л', 24.5) RETURNING id INTO i_herb;

  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'CPP-03', 'CPP', 'Фунгіцид Амістар Голд', 180, 120, 'л', 38.0) RETURNING id INTO i_fung;

  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'SEED-04', 'Seeds', 'Насіння Pioneer P9241', 210, 50, 'п.о.', 145.0) RETURNING id INTO i_seed;

  -- Stock Receipts
  INSERT INTO public.stock_receipts (tenant_id, inventory_item_id, qty, unit_price_usd, total_cost_usd, supplier_name, invoice_number, created_by_email)
  VALUES
    (p_tenant_id, i_kas, 50000, 0.42, 21000, 'ТОВ Агрохім-Поділля', 'ВН-2026-0142', 'demo@lan.ua'),
    (p_tenant_id, i_fung, 200, 38.0, 7600, 'Syngenta Україна', 'ВН-2026-0188', 'demo@lan.ua');

  -- Fleet
  INSERT INTO public.fleet_units (tenant_id, name, machine_type, external_tracker_id, operator_name, fuel_pct, fuel_norm_l_ha, engine_hours, rpm, status)
  VALUES (p_tenant_id, 'John Deere 8R 340', 'Tractor', 'TRK-8R-01', 'Коваленко О.М.', 78, 13.5, 2410, 1750, 'Active') RETURNING id INTO fl1;

  INSERT INTO public.fleet_units (tenant_id, name, machine_type, external_tracker_id, operator_name, fuel_pct, fuel_norm_l_ha, engine_hours, rpm, status)
  VALUES (p_tenant_id, 'Case IH Patriot 4430', 'Sprayer', 'TRK-SP-02', 'Мельник В.П.', 64, 4.2, 1680, 1520, 'Active') RETURNING id INTO fl2;

  -- Operations (including 1 norm overrun + 1 planned)
  INSERT INTO public.operations (tenant_id, field_id, inventory_item_id, fleet_unit_id, op_type, title, planned_rate_ha, material_qty, fuel_liters, work_cost_usd, labor_cost_usd, operator_name, status)
  VALUES
    (p_tenant_id, f1, i_kas, fl1, 'Fertilizing', 'Підживлення КАС-32', 150, 22200, 1180, 1450, 950, 'Коваленко О.М.', 'Done'),
    (p_tenant_id, f2, i_fung, fl2, 'Spraying', 'Фунгіцидний захист (перевитрата)', 0.6, 132, 420, 900, 620, 'Мельник В.П.', 'Done'),
    (p_tenant_id, f3, i_herb, fl2, 'Spraying', 'Гербіцидна обробка (план)', 0.7, 87.5, 310, 650, 480, 'Мельник В.П.', 'Planned');

  -- Land Leases
  INSERT INTO public.land_leases (tenant_id, field_id, cadastral_number, owner_name, area_ha, annual_rent_usd, expires_at, payment_status)
  VALUES
    (p_tenant_id, f1, '0520681400:02:001:0142', 'Шевченко І.В.', 4.2, 756, '2029-12-31', 'Paid'),
    (p_tenant_id, f2, '0520681400:01:009:0211', 'Бондар О.П.', 5.1, 918, '2027-03-15', 'Overdue'),
    (p_tenant_id, f3, '0520681400:03:004:0088', 'Ткачук Н.С.', 3.8, 684, '2031-10-01', 'Pending');

  -- Harvest Logs
  INSERT INTO public.harvest_logs (tenant_id, field_id, ttn_number, truck_plate, gross_kg, tare_kg, moisture_pct, base_moisture_pct, impurity_pct, base_impurity_pct, price_per_ton_usd, buyer_name)
  VALUES
    (p_tenant_id, f1, 'ТТН-2026-0811', 'AB 4412 CK', 42500, 15200, 16.2, 14.0, 2.4, 2.0, 195, 'Нібулон Елеватор'),
    (p_tenant_id, f2, 'ТТН-2026-0812', 'AB 9021 BK', 39800, 14900, 13.8, 14.0, 1.8, 2.0, 215, 'Кернел Трейд');

  -- Overheads
  INSERT INTO public.overhead_expenses (tenant_id, category, description, amount_usd)
  VALUES
    (p_tenant_id, 'Land Rent', 'Річна оренда паїв (пакет)', 18500),
    (p_tenant_id, 'Admin', 'Єдиний податок 4 група + офіс', 6400);

  RETURN 'OK';
END;
$$;

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES ACROSS ALL TABLES
-- =====================================================================
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'tenant_members', 'fields', 'land_leases', 'inventory_items',
    'stock_receipts', 'fleet_units', 'operations', 'harvest_logs',
    'overhead_expenses', 'scouting_notes', 'sync_logs', 'audit_logs',
    'support_tickets'
  ];
BEGIN
  ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
  DROP POLICY IF EXISTS "tenants_select_member" ON public.tenants;
  CREATE POLICY "tenants_select_member" ON public.tenants
    FOR SELECT USING (public.is_super_admin() OR (public.is_tenant_member(id) AND is_active = true));

  DROP POLICY IF EXISTS "tenants_super_admin_all" ON public.tenants;
  CREATE POLICY "tenants_super_admin_all" ON public.tenants
    FOR ALL USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS "%I_tenant_isolation" ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY "%I_tenant_isolation" ON public.%I FOR ALL USING (public.is_tenant_member(tenant_id)) WITH CHECK (public.is_tenant_member(tenant_id));',
      t, t
    );
  END LOOP;
END $$;

-- =====================================================================
-- REGISTER SUPER ADMIN EMAIL (READY FOR YOUR ACCOUNT)
-- =====================================================================
INSERT INTO public.platform_admins (email)
VALUES ('barach6662001@gmail.com')
ON CONFLICT (email) DO NOTHING;
