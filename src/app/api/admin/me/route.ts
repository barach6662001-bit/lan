import { NextResponse } from "next/server";
import { verifySuperAdmin } from "@/lib/adminAuth";

export async function GET() {
  const ctx = await verifySuperAdmin();
  return NextResponse.json({
    isSuperAdmin: Boolean(ctx),
    email: ctx?.email || null,
  });
}
