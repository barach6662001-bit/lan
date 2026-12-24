export type AgroRole = "owner" | "agronomist" | "cfo" | "storekeeper" | "fleet_manager";

export interface EnabledModules {
  fields: boolean;
  operations: boolean;
  harvest: boolean;
  fleet: boolean;
  sync: boolean;
}

export interface TenantRecord {
  id: string;
  name: string;
  edrpou?: string | null;
  is_active?: boolean;
  max_hectares?: number;
  enabled_modules?: EnabledModules | null;
  admin_notes?: string | null;
  created_at?: string;
}

export interface MemberRecord {
  id: string;
  tenant_id: string;
  user_id: string;
  user_email: string | null;
  role: AgroRole;
  created_at: string;
}

export interface AdminTenantSummary extends TenantRecord {
  fields_count: number;
  total_ha: number;
  members: MemberRecord[];
}

export interface FieldRecord {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  crop: string;
  hybrid?: string | null;
  season_year: number;
  area_ha: number;
  ndvi: number;
  soil_moisture: number;
  planned_yield_tha: number;
  cost_usd: number;
  revenue_usd: number;
  geojson?: Record<string, unknown> | null;
}

export interface LandLeaseRecord {
  id: string;
  tenant_id: string;
  field_id?: string | null;
  cadastral_number: string;
  owner_name: string;
  area_ha: number;
  annual_rent_usd: number;
  expires_at: string;
  payment_status: "Paid" | "Pending" | "Overdue";
  fields?: { name: string } | null;
}

export interface InventoryRecord {
  id: string;
  tenant_id: string;
  sku?: string | null;
  category: string;
  name: string;
  qty: number;
  min_qty: number;
  unit: string;
  unit_price_usd: number;
  updated_at?: string;
}

export interface StockReceiptRecord {
  id: string;
  tenant_id: string;
  inventory_item_id: string;
  qty: number;
  unit_price_usd: number;
  total_cost_usd: number;
  supplier_name?: string | null;
  invoice_number?: string | null;
  notes?: string | null;
  received_at: string;
  created_by_email?: string | null;
  created_at: string;
  inventory_items?: { name: string; unit: string; category: string } | null;
}

export interface FleetRecord {
  id: string;
  tenant_id: string;
  name: string;
  machine_type: string;
  external_tracker_id?: string | null;
  operator_name?: string | null;
  fuel_pct: number;
  fuel_norm_l_ha: number;
  engine_hours: number;
  rpm: number;
  status: string;
}

export interface OperationRecord {
  id: string;
  tenant_id: string;
  field_id: string;
  inventory_item_id?: string | null;
  fleet_unit_id?: string | null;
  op_type: string;
  title: string;
  planned_rate_ha: number;
  material_qty: number;
  fuel_liters: number;
  work_cost_usd: number;
  labor_cost_usd: number;
  total_cost_usd: number;
  operator_name?: string | null;
  status: "Planned" | "Done";
  performed_at: string;
  synced_to_erp: boolean;
  fields?: { name: string; area_ha: number } | null;
  inventory_items?: { name: string; unit: string; category: string } | null;
  fleet_units?: { name: string } | null;
}

export interface HarvestRecord {
  id: string;
  tenant_id: string;
  field_id: string;
  ttn_number: string;
  truck_plate?: string | null;
  gross_kg: number;
  tare_kg: number;
  net_kg: number;
  moisture_pct: number;
  base_moisture_pct: number;
  impurity_pct: number;
  base_impurity_pct: number;
  accountable_kg: number;
  price_per_ton_usd: number;
  total_revenue_usd: number;
  buyer_name?: string | null;
  harvested_at: string;
  fields?: { name: string; crop: string } | null;
}

export interface OverheadRecord {
  id: string;
  tenant_id: string;
  category: string;
  description: string;
  amount_usd: number;
  expense_date: string;
}

export interface ScoutingRecord {
  id: string;
  tenant_id: string;
  field_id: string;
  severity: "OK" | "Warning" | "Critical";
  note: string;
  lat?: number | null;
  lng?: number | null;
  created_at: string;
  fields?: { name: string } | null;
}

export interface SyncLogRecord {
  id: string;
  system_name: string;
  direction: string;
  detail: string;
  status: string;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_email?: string | null;
  action: string;
  created_at: string;
}

export interface SupportTicketRecord {
  id: string;
  tenant_id: string;
  user_email: string;
  category: string;
  subject: string;
  message: string;
  status: "Open" | "Resolved";
  admin_reply?: string | null;
  created_at: string;
  tenants?: { name: string } | null;
}
