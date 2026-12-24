import { NextRequest, NextResponse } from "next/server";
import { getServiceClient } from "@/lib/adminAuth";

export async function POST(req: NextRequest) {
  const secret = process.env.LAN_INTEGRATION_SECRET || "";
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    tenant_id?: string;
    tracker_id?: string;
    fuel_pct?: number;
    engine_hours?: number;
    rpm?: number;
    status?: string;
  };

  if (!body.tenant_id || !body.tracker_id) {
    return NextResponse.json({ error: "tenant_id and tracker_id required" }, { status: 400 });
  }

  const service = getServiceClient();
  const { data: unit } = await service
    .from("fleet_units")
    .select("*")
    .eq("tenant_id", body.tenant_id)
    .eq("external_tracker_id", body.tracker_id)
    .maybeSingle();

  if (!unit) {
    return NextResponse.json({ error: "Tracker not matched" }, { status: 404 });
  }

  const prevFuel = Number(unit.fuel_pct || 0);
  const nextFuel = body.fuel_pct !== undefined ? Number(body.fuel_pct) : prevFuel;

  await service
    .from("fleet_units")
    .update({
      fuel_pct: nextFuel,
      engine_hours: body.engine_hours ?? unit.engine_hours,
      rpm: body.rpm ?? unit.rpm,
      status: body.status ?? unit.status,
    })
    .eq("id", unit.id);

  // Sharp fuel drop (> 12% in one packet) alert
  if (prevFuel - nextFuel >= 12) {
    await service.from("audit_logs").insert({
      tenant_id: body.tenant_id,
      actor_email: "GPS-GUARD",
      action: `ALERT: Різке падіння пального на ${unit.name} (${prevFuel}% -> ${nextFuel}%)`,
    });
  }

  return NextResponse.json({ status: "OK", unit_id: unit.id });
}
