import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

interface IncomingStockItem {
  sku?: string;
  category?: string;
  name: string;
  qty: number;
  unit?: string;
  unit_price_usd?: number;
}

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  );
}

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.LAN_INTEGRATION_SECRET;
  return Boolean(secret && req.headers.get("x-lan-secret") === secret);
}

// GET: 1C / BAS pulls unsynced completed write-off operations
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const tenantId = req.headers.get("x-tenant-id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing x-tenant-id header" }, { status: 400 });
  }

  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("operations")
    .select("id, performed_at, op_type, title, material_qty, fuel_liters, labor_cost_usd, total_cost_usd, fields(code, name), inventory_items(sku, name, unit)")
    .eq("tenant_id", tenantId)
    .eq("status", "Done")
    .eq("synced_to_erp", false);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("sync_logs").insert({
    tenant_id: tenantId,
    system_name: "1C / BAS (REST/OData)",
    direction: "PUSH",
    detail: `Exported ${data?.length || 0} completed write-off acts`,
    status: "OK",
  });

  return NextResponse.json({ count: data?.length || 0, operations: data || [] });
}

// POST: 1C / BAS pushes warehouse stock receipts into LAN OS
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as { tenant_id?: string; items?: IncomingStockItem[] };
  if (!body.tenant_id || !Array.isArray(body.items)) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const supabase = getAdminClient();
  const rows = body.items.map((item: IncomingStockItem) => ({
    tenant_id: body.tenant_id,
    sku: item.sku || null,
    category: item.category || "Fertilizer",
    name: item.name,
    qty: Number(item.qty) || 0,
    unit: item.unit || "л",
    unit_price_usd: Number(item.unit_price_usd) || 0,
  }));

  const { error } = await supabase.from("inventory_items").insert(rows);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("sync_logs").insert({
    tenant_id: body.tenant_id,
    system_name: "1C / BAS (REST/OData)",
    direction: "PULL",
    detail: `Imported ${rows.length} inventory items from accounting`,
    status: "OK",
  });

  return NextResponse.json({ imported: rows.length, status: "OK" });
}
