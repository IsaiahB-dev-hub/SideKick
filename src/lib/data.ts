import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Business } from "@/lib/types";

/** The signed-in pro and their business (null if they haven't finished setup). */
export const getSession = cache(async () => {
  await connection(); // always render per request, even before Supabase is set up
  if (!isSupabaseConfigured) return { supabase: null, user: null, business: null };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, business: null };
  const { data } = await supabase.from("businesses").select("*").eq("owner_id", user.id).maybeSingle();
  return { supabase, user, business: (data as Business | null) ?? null };
});

/** For pro pages: sends signed-out visitors to sign in, and new pros to setup. */
export async function requireBusiness() {
  const s = await getSession();
  if (!s.supabase || !s.user) redirect("/login");
  if (!s.business || !s.business.onboarded_at) redirect("/onboarding");
  return { supabase: s.supabase, user: s.user, business: s.business };
}
