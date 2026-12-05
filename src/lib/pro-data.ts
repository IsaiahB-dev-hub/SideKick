import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Service, WorkingHours } from "@/lib/types";

/** One barber's active services and weekly hours. */
export async function loadServicesAndHours(supabase: SupabaseClient, staffId: string) {
  const [{ data: services }, { data: hours }] = await Promise.all([
    supabase.from("services").select("*").eq("staff_id", staffId).eq("active", true).order("sort"),
    supabase.from("working_hours").select("*").eq("staff_id", staffId),
  ]);
  return { services: (services ?? []) as Service[], hours: (hours ?? []) as WorkingHours[] };
}
