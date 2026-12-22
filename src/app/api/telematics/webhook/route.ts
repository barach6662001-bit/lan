import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

interface TelematicsPayload {
  tenant_id?: string;
  external_tracker_id?: string;
  fuel_pct?: number;
  engine_hours?: number;
  rpm?: number;
  lat?: number;
  lng?: number;
}

export async function POST(req: NextRequest) {
  const secret = process.env.LAN_INTEGRATION_SECRET;
  if (!secret || req.headers.get("x-lan-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as TelematicsPayload;
  if (!body.tenant_id || !body.external_tracker_id) {
    return NextResponse.json({ error: "Missing tenant_id or external_tracker_id" }, { status: 400 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || ""
  );

  const { data: existing } = await supabase
    .from("fleet_units")
    .select("id, name, fuel_pct")
    .eq("tenant_id", body.tenant_id)
    .eq("external_tracker_id", body.external_tracker_id)
    .single();

  if (!existing) {
    return NextResponse.json({ error: "Tracker not registered" }, { status: 404 });
  }

  const nextFuel = Number(body.fuel_pct ?? existing.fuel_pct);
  const nextRpm = Number(body.rpm ?? 0);

  if (nextRpm === 0 && Number(existing.fuel_pct) - nextFuel > 10) {
    await supabase.from("audit_logs").insert({
      tenant_id: body.tenant_id,
      actor_email: "TELEMATICS-BOT",
      action: `ALERT: Sudden fuel drop on ${existing.name} (${existing.fuel_pct}% -> ${nextFuel}%)`,
    });
  }

  await supabase
    .from("fleet_units")
    .update({
      fuel_pct: nextFuel,
      engine_hours: Number(body.engine_hours ?? 0),
      rpm: nextRpm,
      lat: body.lat ?? null,
      lng: body.lng ?? null,
      status: nextRpm > 0 ? "Active" : "Standby",
      updated_at: new Date().toISOString(),
    })
    .eq("id", existing.id);

  return NextResponse.json({ status: "updated", unit: existing.name });
}
