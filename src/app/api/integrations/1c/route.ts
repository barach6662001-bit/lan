import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/adminAuth";

function checkAuth(req: NextRequest): boolean {
  const secret = process.env.LAN_INTEGRATION_SECRET || "";
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const tenantId = new URL(req.url).searchParams.get("tenant_id");
  if (!tenantId) {
    return NextResponse.json({ error: "Missing tenant_id" }, { status: 400 });
  }

  const service = getServiceClient();
  const [ops, receipts] = await Promise.all([
    service
      .from("operations")
      .select("id, title, op_type, material_qty, fuel_liters, total_cost_usd, performed_at, fields(name), inventory_items(name, sku, unit)")
      .eq("tenant_id", tenantId)
      .eq("status", "Done")
      .eq("synced_to_erp", false),
    service
      .from("stock_receipts")
      .select("id, qty, unit_price_usd, total_cost_usd, supplier_name, invoice_number, received_at, inventory_items(name, sku, unit)")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  await service.from("sync_logs").insert({
    tenant_id: tenantId,
    system_name: "1C / BAS Agro",
    direction: "OUTBOUND",
    detail: `Exported ${(ops.data || []).length} write-offs & ${(receipts.data || []).length} receipts`,
    status: "OK",
  });

  return NextResponse.json({
    tenant_id: tenantId,
    write_offs: ops.data || [],
    receipts: receipts.data || [],
  });
}

export async function POST(req: NextRequest) {
  if (!checkAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json()) as {
    tenant_id?: string;
    ack_operation_ids?: string[];
    inventory?: { sku?: string; name: string; category?: string; qty: number; unit?: string; unit_price_usd: number }[];
  };
  if (!body.tenant_id) {
    return NextResponse.json({ error: "Missing tenant_id" }, { status: 400 });
  }

  const service = getServiceClient();
  if (body.ack_operation_ids && body.ack_operation_ids.length > 0) {
    await service
      .from("operations")
      .update({ synced_to_erp: true })
      .eq("tenant_id", body.tenant_id)
      .in("id", body.ack_operation_ids);
  }

  if (body.inventory && body.inventory.length > 0) {
    for (const item of body.inventory) {
      await service.from("inventory_items").insert({
        tenant_id: body.tenant_id,
        sku: item.sku || null,
        name: item.name,
        category: item.category || "Fertilizer",
        qty: item.qty,
        unit: item.unit || "л",
        unit_price_usd: item.unit_price_usd,
      });
    }
  }

  await service.from("sync_logs").insert({
    tenant_id: body.tenant_id,
    system_name: "1C / BAS Agro",
    direction: "INBOUND",
    detail: `Synced ${(body.inventory || []).length} stock items, ack ${(body.ack_operation_ids || []).length} ops`,
    status: "OK",
  });

  return NextResponse.json({ status: "OK" });
}
