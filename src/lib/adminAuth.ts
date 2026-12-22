import { createClient as createServiceClient } from "@supabase/supabase-js";
import { createClient as createServerSupabase } from "@/lib/supabase/server";

export function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

export async function verifySuperAdmin() {
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return null;
  }

  const emailLower = user.email.toLowerCase().trim();
  const service = getServiceClient();

  // Check 1: optional Vercel env SUPER_ADMIN_EMAIL (comma-separated list supported)
  const envAdmins = (process.env.SUPER_ADMIN_EMAIL || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (envAdmins.includes(emailLower)) {
    return { user, email: emailLower, service };
  }

  // Check 2: public.platform_admins table in Supabase
  const { data } = await service
    .from("platform_admins")
    .select("email")
    .ilike("email", emailLower)
    .maybeSingle();

  if (data) {
    return { user, email: emailLower, service };
  }

  return null;
}
