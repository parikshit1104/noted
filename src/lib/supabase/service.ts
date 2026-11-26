import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/** Server-only privileged access. Never import from client components. */
export function createServiceClient() {
  const { NEXT_PUBLIC_SUPABASE_URL } = publicEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Server configuration unavailable");
  return createClient(NEXT_PUBLIC_SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
