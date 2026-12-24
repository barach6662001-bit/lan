import { NextRequest, NextResponse } from "next/server";
import { verifySuperAdmin } from "@/lib/adminAuth";

export async function GET() {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { data, error } = await ctx.service
    .from("support_tickets")
    .select("*, tenants(name)")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ tickets: [], warning: error.message });
  }
  return NextResponse.json({ tickets: data || [] });
}

export async function PATCH(req: NextRequest) {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json()) as { id?: string; status?: "Open" | "Resolved"; admin_reply?: string };
  if (!body.id) {
    return NextResponse.json({ error: "Missing ticket id" }, { status: 400 });
  }
  const { data, error } = await ctx.service
    .from("support_tickets")
    .update({
      status: body.status || "Resolved",
      admin_reply: body.admin_reply ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ticket: data });
}
