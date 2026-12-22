import { NextRequest, NextResponse } from "next/server";
import { verifySuperAdmin } from "@/lib/adminAuth";
import type { AgroRole } from "@/types/agro";

export async function POST(req: NextRequest) {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const body = (await req.json()) as {
    tenant_id?: string;
    email?: string;
    password?: string;
    role?: AgroRole;
  };

  if (!body.tenant_id || !body.email?.trim()) {
    return NextResponse.json({ error: "tenant_id and email are required" }, { status: 400 });
  }

  const targetEmail = body.email.trim().toLowerCase();
  const role: AgroRole = body.role || "owner";

  // Check if auth user already exists
  const { data: listed } = await ctx.service.auth.admin.listUsers({ perPage: 1000 });
  let userId = listed?.users?.find((u) => u.email?.toLowerCase() === targetEmail)?.id || null;
  let createdNew = false;

  if (!userId) {
    if (!body.password || body.password.length < 6) {
      return NextResponse.json(
        { error: "New user requires a password of at least 6 characters" },
        { status: 400 }
      );
    }
    const { data: created, error: createErr } = await ctx.service.auth.admin.createUser({
      email: targetEmail,
      password: body.password,
      email_confirm: true,
    });
    if (createErr || !created.user) {
      return NextResponse.json({ error: createErr?.message || "Failed to create user" }, { status: 500 });
    }
    userId = created.user.id;
    createdNew = true;
  } else if (body.password && body.password.length >= 6) {
    // Allow Super Admin to optionally reset user's password when updating
    await ctx.service.auth.admin.updateUserById(userId, {
      password: body.password,
      email_confirm: true,
    });
  }

  const { error: memberErr } = await ctx.service.from("tenant_members").upsert(
    {
      tenant_id: body.tenant_id,
      user_id: userId,
      user_email: targetEmail,
      role,
    },
    { onConflict: "tenant_id,user_id" }
  );

  if (memberErr) {
    return NextResponse.json({ error: memberErr.message }, { status: 500 });
  }

  await ctx.service.from("audit_logs").insert({
    tenant_id: body.tenant_id,
    actor_email: ctx.email,
    action: `Super Admin assigned ${targetEmail} (${role})`,
  });

  return NextResponse.json({ status: "OK", createdNew, email: targetEmail, role });
}

export async function DELETE(req: NextRequest) {
  const ctx = await verifySuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const memberId = searchParams.get("memberId");
  if (!memberId) {
    return NextResponse.json({ error: "Missing memberId" }, { status: 400 });
  }

  const { error } = await ctx.service.from("tenant_members").delete().eq("id", memberId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: memberId });
}
