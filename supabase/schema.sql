-- =====================================================================
-- LAN / ЛАН Enterprise Agro-OS v2.0 — Production PostgreSQL + PostGIS
-- 100% Idempotent: safe to run on a fresh DB OR upgrade an existing DB
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. ROLE ENUM (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'agro_role') THEN
    CREATE TYPE public.agro_role AS ENUM ('owner', 'agronomist', 'cfo', 'storekeeper', 'fleet_manager');
  END IF;
END $$;

-- 2. TENANTS (Enterprises / Legal Entities)
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name text NOT NULL,
  edrpou text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. TENANT MEMBERS (RBAC)
CREATE TABLE IF NOT EXISTS public.tenant_members (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text,
  role public.agro_role NOT NULL DEFAULT 'agronomist',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, user_id)
);
ALTER TABLE public.tenant_members ADD COLUMN IF NOT EXISTS user_email text;

-- 4. FIELDS (GIS Polygons + Unit Economics)
CREATE TABLE IF NOT EXISTS public.fields (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  crop text NOT NULL,
  hybrid text,
  season_year integer NOT NULL DEFAULT 2026,
  area_ha numeric(12,2) NOT NULL DEFAULT 0,
  ndvi numeric(4,2) NOT NULL DEFAULT 0.75,
  soil_moisture numeric(5,1) NOT NULL DEFAULT 28.0,
  planned_yield_tha numeric(6,2) NOT NULL DEFAULT 6.5,
  cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  revenue_usd numeric(14,2) NOT NULL DEFAULT 0,
  geojson jsonb,
  geom geometry(Polygon, 4326),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fields ADD COLUMN IF NOT EXISTS hybrid text;
ALTER TABLE public.fields ADD COLUMN IF NOT EXISTS season_year integer NOT NULL DEFAULT 2026;
ALTER TABLE public.fields ADD COLUMN IF NOT EXISTS soil_moisture numeric(5,1) NOT NULL DEFAULT 28.0;
ALTER TABLE public.fields ADD COLUMN IF NOT EXISTS planned_yield_tha numeric(6,2) NOT NULL DEFAULT 6.5;
CREATE INDEX IF NOT EXISTS idx_fields_tenant ON public.fields(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fields_geom ON public.fields USING GIST(geom);

-- 5. LAND LEASES (Пайщики / Договоры аренды)
CREATE TABLE IF NOT EXISTS public.land_leases (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid REFERENCES public.fields(id) ON DELETE SET NULL,
  cadastral_number text NOT NULL,
  owner_name text NOT NULL,
  area_ha numeric(10,2) NOT NULL DEFAULT 0,
  annual_rent_usd numeric(12,2) NOT NULL DEFAULT 0,
  expires_at date NOT NULL DEFAULT (current_date + interval '5 years'),
  payment_status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_leases_tenant ON public.land_leases(tenant_id);

-- 6. INVENTORY (Warehouse TMC)
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  sku text,
  category text NOT NULL DEFAULT 'Fertilizer',
  name text NOT NULL,
  qty numeric(14,2) NOT NULL DEFAULT 0,
  min_qty numeric(14,2) NOT NULL DEFAULT 100,
  unit text NOT NULL DEFAULT 'л',
  unit_price_usd numeric(12,2) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Fertilizer';
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS min_qty numeric(14,2) NOT NULL DEFAULT 100;
CREATE INDEX IF NOT EXISTS idx_inventory_tenant ON public.inventory_items(tenant_id);

-- 7. FLEET & CAN-BUS TELEMATICS
CREATE TABLE IF NOT EXISTS public.fleet_units (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  machine_type text NOT NULL DEFAULT 'Tractor',
  external_tracker_id text,
  operator_name text,
  fuel_pct numeric(5,2) NOT NULL DEFAULT 80,
  fuel_norm_l_ha numeric(6,2) NOT NULL DEFAULT 12.0,
  engine_hours numeric(10,1) NOT NULL DEFAULT 0,
  rpm integer NOT NULL DEFAULT 0,
  lat double precision,
  lng double precision,
  status text NOT NULL DEFAULT 'Active',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fleet_units ADD COLUMN IF NOT EXISTS machine_type text NOT NULL DEFAULT 'Tractor';
ALTER TABLE public.fleet_units ADD COLUMN IF NOT EXISTS fuel_norm_l_ha numeric(6,2) NOT NULL DEFAULT 12.0;
CREATE INDEX IF NOT EXISTS idx_fleet_tenant ON public.fleet_units(tenant_id);

-- 8. AGRO-OPERATIONS (Plan / Actual + Norm Overrun Control + Auto Deduction)
CREATE TABLE IF NOT EXISTS public.operations (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.fields(id) ON DELETE CASCADE,
  inventory_item_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
  fleet_unit_id uuid REFERENCES public.fleet_units(id) ON DELETE SET NULL,
  op_type text NOT NULL DEFAULT 'Fertilizing',
  title text NOT NULL,
  planned_rate_ha numeric(10,2) NOT NULL DEFAULT 0,
  material_qty numeric(14,2) NOT NULL DEFAULT 0,
  fuel_liters numeric(10,2) NOT NULL DEFAULT 0,
  work_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  labor_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  total_cost_usd numeric(14,2) NOT NULL DEFAULT 0,
  operator_name text,
  status text NOT NULL DEFAULT 'Done',
  performed_at date NOT NULL DEFAULT current_date,
  synced_to_erp boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS fleet_unit_id uuid REFERENCES public.fleet_units(id) ON DELETE SET NULL;
ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS op_type text NOT NULL DEFAULT 'Fertilizing';
ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS planned_rate_ha numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS fuel_liters numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS labor_cost_usd numeric(14,2) NOT NULL DEFAULT 0;
ALTER TABLE public.operations ADD COLUMN IF NOT EXISTS operator_name text;
CREATE INDEX IF NOT EXISTS idx_operations_tenant ON public.operations(tenant_id);

-- 9. HARVEST & WEIGHBRIDGE (Весовая / ТТН / Зачетный вес / Реализация)
CREATE TABLE IF NOT EXISTS public.harvest_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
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
  price_per_ton_usd numeric(10,2) NOT NULL DEFAULT 180,
  total_revenue_usd numeric(14,2) NOT NULL DEFAULT 0,
  buyer_name text,
  harvested_at date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_harvest_tenant ON public.harvest_logs(tenant_id);

-- 10. OVERHEAD EXPENSES (Косвенные расходы хозяйства)
CREATE TABLE IF NOT EXISTS public.overhead_expenses (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  category text NOT NULL DEFAULT 'Admin',
  description text NOT NULL,
  amount_usd numeric(14,2) NOT NULL DEFAULT 0,
  expense_date date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_overhead_tenant ON public.overhead_expenses(tenant_id);

-- 11. SCOUTING NOTES (Mobile Offline Sync)
CREATE TABLE IF NOT EXISTS public.scouting_notes (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.fields(id) ON DELETE CASCADE,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  severity text NOT NULL DEFAULT 'OK',
  note text NOT NULL,
  lat double precision,
  lng double precision,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.scouting_notes ADD COLUMN IF NOT EXISTS severity text NOT NULL DEFAULT 'OK';

-- 12. 1C / BAS SYNC LOGS
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  system_name text NOT NULL,
  direction text NOT NULL,
  detail text NOT NULL,
  status text NOT NULL DEFAULT 'OK',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 13. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  actor_email text,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- FUNCTIONS & TRIGGERS
-- =====================================================================

CREATE OR REPLACE FUNCTION public.is_tenant_member(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tenant_members
    WHERE tenant_id = p_tenant_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.create_tenant_with_owner(p_name text, p_edrpou text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id uuid;
  v_email text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.tenants (name, edrpou, created_by)
  VALUES (p_name, p_edrpou, auth.uid())
  RETURNING id INTO v_tenant_id;

  INSERT INTO public.tenant_members (tenant_id, user_id, user_email, role)
  VALUES (v_tenant_id, auth.uid(), v_email, 'owner');

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (v_tenant_id, v_email, 'Enterprise created: ' || p_name);

  RETURN v_tenant_id;
END;
$$;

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

  IF v_caller_role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only enterprise owners can add team members';
  END IF;

  SELECT id INTO v_target_uid FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF v_target_uid IS NULL THEN
    RAISE EXCEPTION 'User with this email has not registered yet. Ask them to sign up first.';
  END IF;

  SELECT email INTO v_caller_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.tenant_members (tenant_id, user_id, user_email, role)
  VALUES (p_tenant_id, v_target_uid, lower(trim(p_email)), p_role)
  ON CONFLICT (tenant_id, user_id) DO UPDATE SET role = EXCLUDED.role, user_email = EXCLUDED.user_email;

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (p_tenant_id, v_caller_email, 'Added/updated member ' || lower(trim(p_email)) || ' as ' || p_role::text);

  RETURN 'OK';
END;
$$;

-- Trigger: Operation Insert / Status transition to Done
CREATE OR REPLACE FUNCTION public.handle_operation_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_unit_price numeric(12,2) := 0;
  v_total numeric(14,2) := 0;
  v_should_apply boolean := false;
BEGIN
  IF NEW.inventory_item_id IS NOT NULL AND NEW.material_qty > 0 THEN
    SELECT COALESCE(unit_price_usd, 0) INTO v_unit_price
    FROM public.inventory_items
    WHERE id = NEW.inventory_item_id AND tenant_id = NEW.tenant_id;
  END IF;

  v_total := COALESCE(NEW.work_cost_usd, 0)
           + COALESCE(NEW.labor_cost_usd, 0)
           + (COALESCE(NEW.material_qty, 0) * COALESCE(v_unit_price, 0));
  NEW.total_cost_usd := v_total;

  IF TG_OP = 'INSERT' AND NEW.status = 'Done' THEN
    v_should_apply := true;
  ELSIF TG_OP = 'UPDATE' AND OLD.status <> 'Done' AND NEW.status = 'Done' THEN
    v_should_apply := true;
  END IF;

  IF v_should_apply THEN
    IF NEW.inventory_item_id IS NOT NULL AND NEW.material_qty > 0 THEN
      UPDATE public.inventory_items
      SET qty = GREATEST(0, qty - NEW.material_qty), updated_at = now()
      WHERE id = NEW.inventory_item_id AND tenant_id = NEW.tenant_id;
    END IF;

    UPDATE public.fields
    SET cost_usd = cost_usd + v_total
    WHERE id = NEW.field_id AND tenant_id = NEW.tenant_id;

    IF NEW.fleet_unit_id IS NOT NULL THEN
      UPDATE public.fleet_units
      SET engine_hours = engine_hours + 4.5, updated_at = now()
      WHERE id = NEW.fleet_unit_id AND tenant_id = NEW.tenant_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_operation_insert ON public.operations;
DROP TRIGGER IF EXISTS trg_operation_write ON public.operations;
CREATE TRIGGER trg_operation_write
BEFORE INSERT OR UPDATE ON public.operations
FOR EACH ROW EXECUTE FUNCTION public.handle_operation_write();

-- Trigger: Weighbridge Harvest Insert -> Calculate Net, Accountable Weight, Revenue & Update Field
CREATE OR REPLACE FUNCTION public.handle_harvest_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_net numeric(12,2);
  v_m_factor numeric(10,6) := 1.0;
  v_i_factor numeric(10,6) := 1.0;
  v_acc numeric(12,2);
  v_rev numeric(14,2);
BEGIN
  v_net := GREATEST(0, COALESCE(NEW.gross_kg, 0) - COALESCE(NEW.tare_kg, 0));
  IF NEW.moisture_pct > NEW.base_moisture_pct AND NEW.base_moisture_pct < 100 THEN
    v_m_factor := (100.0 - NEW.moisture_pct) / (100.0 - NEW.base_moisture_pct);
  END IF;
  IF NEW.impurity_pct > NEW.base_impurity_pct AND NEW.base_impurity_pct < 100 THEN
    v_i_factor := (100.0 - NEW.impurity_pct) / (100.0 - NEW.base_impurity_pct);
  END IF;

  v_acc := ROUND(v_net * v_m_factor * v_i_factor, 2);
  v_rev := ROUND((v_acc / 1000.0) * COALESCE(NEW.price_per_ton_usd, 0), 2);

  NEW.net_kg := v_net;
  NEW.accountable_kg := v_acc;
  NEW.total_revenue_usd := v_rev;

  UPDATE public.fields
  SET revenue_usd = revenue_usd + v_rev
  WHERE id = NEW.field_id AND tenant_id = NEW.tenant_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_harvest_insert ON public.harvest_logs;
CREATE TRIGGER trg_harvest_insert
BEFORE INSERT ON public.harvest_logs
FOR EACH ROW EXECUTE FUNCTION public.handle_harvest_insert();

-- RPC: Optional 1-click realistic farm dataset for quick evaluation
CREATE OR REPLACE FUNCTION public.seed_demo_enterprise_data(p_tenant_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_f1 uuid; v_f2 uuid; v_f3 uuid; v_f4 uuid;
  v_i1 uuid; v_i2 uuid; v_i3 uuid; v_i4 uuid; v_i5 uuid;
  v_fl1 uuid; v_fl2 uuid; v_fl3 uuid;
  v_email text;
BEGIN
  IF NOT public.is_tenant_member(p_tenant_id) THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, cost_usd, revenue_usd, geojson)
  VALUES (
    p_tenant_id, 'F-101', 'Північний масив №1', 'Corn', 'Pioneer P9241', 148, 0.84, 31.2, 9.5, 42000, 0,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.41,49.245],[28.435,49.247],[28.438,49.233],[28.412,49.231],[28.41,49.245]]]}}'::jsonb
  ) RETURNING id INTO v_f1;

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, cost_usd, revenue_usd, geojson)
  VALUES (
    p_tenant_id, 'F-102', 'Східна ділянка №2', 'Wheat', 'Подолянка', 215, 0.66, 22.5, 6.8, 51000, 0,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.442,49.248],[28.475,49.250],[28.472,49.234],[28.440,49.233],[28.442,49.248]]]}}'::jsonb
  ) RETURNING id INTO v_f2;

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, cost_usd, revenue_usd, geojson)
  VALUES (
    p_tenant_id, 'F-103', 'Долина №3', 'Sunflower', 'Syngenta Суміко', 112, 0.79, 27.8, 3.4, 29500, 0,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.412,49.228],[28.438,49.229],[28.435,49.216],[28.410,49.217],[28.412,49.228]]]}}'::jsonb
  ) RETURNING id INTO v_f3;

  INSERT INTO public.fields (tenant_id, code, name, crop, hybrid, area_ha, ndvi, soil_moisture, planned_yield_tha, cost_usd, revenue_usd, geojson)
  VALUES (
    p_tenant_id, 'F-104', 'Західний клин №4', 'Soy', 'Аполло', 96, 0.87, 30.4, 3.1, 24000, 0,
    '{"type":"Feature","geometry":{"type":"Polygon","coordinates":[[[28.441,49.229],[28.469,49.230],[28.466,49.216],[28.440,49.217],[28.441,49.229]]]}}'::jsonb
  ) RETURNING id INTO v_f4;

  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'FERT-01', 'Fertilizer', 'КАС-32 (Добриво)', 24000, 5000, 'л', 0.52) RETURNING id INTO v_i1;
  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'FUEL-01', 'Fuel', 'Дизельне пальне Євро-5', 14200, 4000, 'л', 1.38) RETURNING id INTO v_i2;
  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'CPP-01', 'CPP', 'Фунгіцид Амістар Голд', 95, 120, 'л', 39.0) RETURNING id INTO v_i3;
  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'SEED-01', 'Seeds', 'Насіння кукурудзи P9241', 260, 50, 'п.о.', 148.0) RETURNING id INTO v_i4;
  INSERT INTO public.inventory_items (tenant_id, sku, category, name, qty, min_qty, unit, unit_price_usd)
  VALUES (p_tenant_id, 'CPP-02', 'CPP', 'Гербіцид Пріма Форте', 48, 60, 'л', 28.5) RETURNING id INTO v_i5;

  INSERT INTO public.fleet_units (tenant_id, name, machine_type, external_tracker_id, operator_name, fuel_pct, fuel_norm_l_ha, engine_hours, rpm, status)
  VALUES (p_tenant_id, 'John Deere 8R 340', 'Tractor', 'TRK-JD-8340', 'О. Коваленко', 76, 14.5, 2140, 1820, 'Active') RETURNING id INTO v_fl1;
  INSERT INTO public.fleet_units (tenant_id, name, machine_type, external_tracker_id, operator_name, fuel_pct, fuel_norm_l_ha, engine_hours, rpm, status)
  VALUES (p_tenant_id, 'Case IH Magnum 380', 'Tractor', 'TRK-CIH-380', 'І. Мельник', 61, 15.2, 1890, 1650, 'Active') RETURNING id INTO v_fl2;
  INSERT INTO public.fleet_units (tenant_id, name, machine_type, external_tracker_id, operator_name, fuel_pct, fuel_norm_l_ha, engine_hours, rpm, status)
  VALUES (p_tenant_id, 'Claas Lexion 8700', 'Harvester', 'TRK-CL-8700', 'В. Савченко', 89, 18.0, 940, 0, 'Standby') RETURNING id INTO v_fl3;

  -- Operations (one intentionally exceeds planned rate by >5% to show overrun detection!)
  INSERT INTO public.operations (tenant_id, field_id, inventory_item_id, fleet_unit_id, op_type, title, planned_rate_ha, material_qty, fuel_liters, work_cost_usd, labor_cost_usd, operator_name, status)
  VALUES
    (p_tenant_id, v_f1, v_i1, v_fl1, 'Fertilizing', 'Підживлення КАС-32', 120, 17800, 890, 2100, 1450, 'О. Коваленко', 'Done'),
    (p_tenant_id, v_f2, v_i3, v_fl2, 'Spraying', 'Фунгіцидний захист (перевитрата норми)', 0.5, 132, 620, 1800, 1100, 'І. Мельник', 'Done'),
    (p_tenant_id, v_f3, v_i5, v_fl1, 'Spraying', 'Планова гербіцидна обробка', 0.6, 67, 410, 1250, 780, 'О. Коваленко', 'Planned');

  -- Land leases
  INSERT INTO public.land_leases (tenant_id, field_id, cadastral_number, owner_name, area_ha, annual_rent_usd, expires_at, payment_status)
  VALUES
    (p_tenant_id, v_f1, '0520681400:02:001:0142', 'Петренко М.І.', 4.15, 747, current_date + interval '4 years', 'Paid'),
    (p_tenant_id, v_f2, '0520681400:02:003:0088', 'Сидоренко Г.В.', 3.80, 684, current_date + interval '45 days', 'Pending'),
    (p_tenant_id, v_f3, '0520681400:01:009:0211', 'Бондар О.П.', 5.10, 918, current_date - interval '10 days', 'Overdue');

  -- Harvest weighbridge logs (consolidated seasonal lots -> auto-updates field revenue!)
  INSERT INTO public.harvest_logs (tenant_id, field_id, ttn_number, truck_plate, gross_kg, tare_kg, moisture_pct, base_moisture_pct, impurity_pct, base_impurity_pct, price_per_ton_usd, buyer_name)
  VALUES
    (p_tenant_id, v_f1, 'ТТН-2026-0841 (Партія 1)', 'AB 4412 CK', 940000, 310000, 16.2, 14.0, 2.6, 2.0, 195, 'Kernel Trade'),
    (p_tenant_id, v_f1, 'ТТН-2026-0842 (Партія 2)', 'AB 9021 EP', 890000, 290000, 15.5, 14.0, 2.3, 2.0, 195, 'Kernel Trade'),
    (p_tenant_id, v_f2, 'ТТН-2026-0719 (Партія 1)', 'AB 4412 CK', 1620000, 510000, 13.8, 14.0, 1.9, 2.0, 218, 'Nibulon'),
    (p_tenant_id, v_f3, 'ТТН-2026-0905 (Партія 1)', 'AB 7710 KM', 540000, 180000, 9.2, 8.0, 3.5, 3.0, 415, 'Bunge Ukraine'),
    (p_tenant_id, v_f4, 'ТТН-2026-0944 (Партія 1)', 'AB 3318 BH', 430000, 150000, 12.1, 12.0, 2.1, 2.0, 430, 'ADM Trading');

  -- Overhead expenses
  INSERT INTO public.overhead_expenses (tenant_id, category, description, amount_usd)
  VALUES
    (p_tenant_id, 'Land Rent', 'Виплата орендної плати за паї (І транш)', 18500),
    (p_tenant_id, 'Maintenance', 'ТО та запчастини тракторного парку', 6400),
    (p_tenant_id, 'Admin', 'Охорона, офіс, GPS-моніторинг та податки', 4900);

  -- Scouting note
  INSERT INTO public.scouting_notes (tenant_id, field_id, severity, note, lat, lng)
  VALUES
    (p_tenant_id, v_f2, 'Warning', 'Виявлено просідання NDVI у східній частині, рекомендовано перевірити вологість та підживлення.', 49.241, 28.458);

  INSERT INTO public.sync_logs (tenant_id, system_name, direction, detail, status)
  VALUES (p_tenant_id, 'BAS АГРО (OData v4)', '2-WAY', 'Ініціалізовано конектор та завантажено базові довідники', 'OK');

  INSERT INTO public.audit_logs (tenant_id, actor_email, action)
  VALUES (p_tenant_id, v_email, 'Loaded starter enterprise dataset (4 fields, warehouse, fleet, harvest, leases)');

  RETURN 'OK';
END;
$$;

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) — STRICT TENANT ISOLATION (IDEMPOTENT)
-- =====================================================================
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.land_leases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fleet_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.harvest_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.overhead_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scouting_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenants_select_member" ON public.tenants;
CREATE POLICY "tenants_select_member" ON public.tenants
  FOR SELECT USING (public.is_tenant_member(id));

DROP POLICY IF EXISTS "members_select_own_tenant" ON public.tenant_members;
CREATE POLICY "members_select_own_tenant" ON public.tenant_members
  FOR SELECT USING (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "fields_tenant_all" ON public.fields;
CREATE POLICY "fields_tenant_all" ON public.fields
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "leases_tenant_all" ON public.land_leases;
CREATE POLICY "leases_tenant_all" ON public.land_leases
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "inventory_tenant_all" ON public.inventory_items;
CREATE POLICY "inventory_tenant_all" ON public.inventory_items
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "fleet_tenant_all" ON public.fleet_units;
CREATE POLICY "fleet_tenant_all" ON public.fleet_units
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "operations_tenant_all" ON public.operations;
CREATE POLICY "operations_tenant_all" ON public.operations
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "harvest_tenant_all" ON public.harvest_logs;
CREATE POLICY "harvest_tenant_all" ON public.harvest_logs
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "overhead_tenant_all" ON public.overhead_expenses;
CREATE POLICY "overhead_tenant_all" ON public.overhead_expenses
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "scouting_tenant_all" ON public.scouting_notes;
CREATE POLICY "scouting_tenant_all" ON public.scouting_notes
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "sync_logs_tenant_all" ON public.sync_logs;
CREATE POLICY "sync_logs_tenant_all" ON public.sync_logs
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));

DROP POLICY IF EXISTS "audit_logs_tenant_all" ON public.audit_logs;
CREATE POLICY "audit_logs_tenant_all" ON public.audit_logs
  FOR ALL USING (public.is_tenant_member(tenant_id))
  WITH CHECK (public.is_tenant_member(tenant_id));
