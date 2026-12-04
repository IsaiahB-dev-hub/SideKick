import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseSecretKey, supabaseUrl } from "@/lib/env";

/**
 * Server-only client with full database access. Used for public booking pages,
 * where the visitor isn't signed in. Only ever return safe, filtered data from it.
 */
export function createAdminClient() {
  return createClient(supabaseUrl, supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
