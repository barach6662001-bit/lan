import { NextRequest, NextResponse } from "next/server";
import { verifySuperAdmin } from "@/lib/adminAuth";
import type { EnabledModules, MemberRecord } from "@/types/agro";

export async function GET() {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const [tRes, fRes, mRes] = await Promise.all([
    ctx.service.from("tenants").select("*").order("created_at", { ascending: false }),
    ctx.service.from("fields").select("tenant_id, area_ha"),
    ctx.service.from("tenant_members").select("*").order("created_at", { ascending: true }),
  ]);

  if (tRes.error) {
    return NextResponse.json({ error: tRes.error.message }, { status: 500 });
  }

  const fieldsByTenant: Record<string, { count: number; ha: number }> = {};
  (fRes.data || []).forEach((row: { tenant_id: string; area_ha: number }) => {
    if (!fieldsByTenant[row.tenant_id]) {
      fieldsByTenant[row.tenant_id] = { count: 0, ha: 0 };
    }
    fieldsByTenant[row.tenant_id].count += 1;
    fieldsByTenant[row.tenant_id].ha += Number(row.area_ha || 0);
  });

  const membersByTenant: Record<string, MemberRecord[]> = {};
  ((mRes.data || []) as MemberRecord[]).forEach((m) => {
    if (!membersByTenant[m.tenant_id]) membersByTenant[m.tenant_id] = [];
    membersByTenant[m.tenant_id].push(m);
  });

  const enriched = (tRes.data || []).map((t) => ({
    ...t,
    fields_count: fieldsByTenant[t.id]?.count || 0,
    total_ha: Math.round((fieldsByTenant[t.id]?.ha || 0) * 100) / 100,
    members: membersByTenant[t.id] || [],
  }));

  return NextResponse.json({ tenants: enriched });
}

export async function POST(req: NextRequest) {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const body = (await req.json()) as {
    name?: string;
    edrpou?: string;
    max_hectares?: number;
    enabled_modules?: EnabledModules;
    admin_notes?: string;
    owner_email?: string;
    owner_password?: string;
  };

  if (!body.name || !body.name.trim()) {
    return NextResponse.json({ error: "Enterprise name is required" }, { status: 400 });
  }

  const modules: EnabledModules = body.enabled_modules || {
    fields: true,
    operations: true,
    harvest: true,
    fleet: true,
    sync: true,
  };

  const { data: tenant, error } = await ctx.service
    .from("tenants")
    .insert({
      name: body.name.trim(),
      edrpou: body.edrpou?.trim() || null,
      is_active: true,
      max_hectares: Number(body.max_hectares) || 5000,
      enabled_modules: modules,
      admin_notes: body.admin_notes?.trim() || null,
      created_by: ctx.user.id,
    })
    .select("*")
    .single();

  if (error || !tenant) {
    return NextResponse.json({ error: error?.message || "Failed to create enterprise" }, { status: 500 });
  }

  await ctx.service.from("audit_logs").insert({
    tenant_id: tenant.id,
    actor_email: ctx.email,
    action: `Super Admin created enterprise "${tenant.name}" (limit: ${tenant.max_hectares} ha)`,
  });

  // Optionally provision initial client Owner user right away
  let provisionedOwner: string | null = null;
  if (body.owner_email && body.owner_email.trim()) {
    const targetEmail = body.owner_email.trim().toLowerCase();
    const { data: existingUsers } = await ctx.service.auth.admin.listUsers({ perPage: 1000 });
    let targetUserId =
      existingUsers?.users?.find((u) => u.email?.toLowerCase() === targetEmail)?.id || null;

    if (!targetUserId) {
      const pwd = body.owner_password && body.owner_password.length >= 6 ? body.owner_password : null;
      if (!pwd) {
        return NextResponse.json({
          tenant,
          warning: "Enterprise created, but client password must be at least 6 characters to create a new user.",
        });
      }
      const { data: created, error: createErr } = await ctx.service.auth.admin.createUser({
        email: targetEmail,
        password: pwd,
        email_confirm: true,
      });
      if (createErr || !created.user) {
        return NextResponse.json({
          tenant,
          warning: `Enterprise created, user error: ${createErr?.message || "failed"}`,
        });
      }
      targetUserId = created.user.id;
    }

    await ctx.service.from("tenant_members").upsert(
      {
        tenant_id: tenant.id,
        user_id: targetUserId,
        user_email: targetEmail,
        role: "owner",
      },
      { onConflict: "tenant_id,user_id" }
    );
    provisionedOwner = targetEmail;
  }

  return NextResponse.json({ tenant, provisionedOwner });
}

export async function PATCH(req: NextRequest) {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const body = (await req.json()) as {
    id?: string;
    name?: string;
    edrpou?: string | null;
    is_active?: boolean;
    max_hectares?: number;
    enabled_modules?: EnabledModules;
    admin_notes?: string | null;
  };

  if (!body.id) {
    return NextResponse.json({ error: "Missing enterprise id" }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim();
  if (body.edrpou !== undefined) patch.edrpou = body.edrpou?.trim() || null;
  if (typeof body.is_active === "boolean") patch.is_active = body.is_active;
  if (body.max_hectares !== undefined) patch.max_hectares = Number(body.max_hectares) || 5000;
  if (body.enabled_modules !== undefined) patch.enabled_modules = body.enabled_modules;
  if (body.admin_notes !== undefined) patch.admin_notes = body.admin_notes?.trim() || null;

  const { data, error } = await ctx.service
    .from("tenants")
    .update(patch)
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await ctx.service.from("audit_logs").insert({
    tenant_id: body.id,
    actor_email: ctx.email,
    action: `Super Admin updated enterprise settings (active=${String(data.is_active)}, limit=${data.max_hectares} ha)`,
  });

  return NextResponse.json({ tenant: data });
}

export async function DELETE(req: NextRequest) {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });
  }

  const { error } = await ctx.service.from("tenants").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: id });
}
