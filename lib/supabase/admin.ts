import { createClient } from "@supabase/supabase-js";

// Service-role Supabase client for server-side automation (admin ingest
// routes, scheduled jobs). Bypasses RLS, so use it only inside server-only
// code that has already authenticated the caller through another mechanism
// (e.g. a shared bearer token).

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL must be set."
    );
  }
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
