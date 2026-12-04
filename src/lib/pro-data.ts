import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Service, WorkingHours } from "@/lib/types";

export async function loadServicesAndHours(supabase: SupabaseClient, businessId: string) {
  const [{ data: services }, { data: hours }] = await Promise.all([
    supabase.from("services").select("*").eq("business_id", businessId).eq("active", true).order("sort"),
    supabase.from("working_hours").select("*").eq("business_id", businessId),
  ]);
  return { services: (services ?? []) as Service[], hours: (hours ?? []) as WorkingHours[] };
}
