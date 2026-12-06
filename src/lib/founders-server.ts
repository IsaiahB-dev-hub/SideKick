import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { FOUNDING_SPOTS, spotNumber, spotsLeft, type FounderKind, type FounderStatus } from "@/lib/founders";

export type FounderRow = { business_id: string; kind: FounderKind; claimed_at: string };

/** Every founder and early-list row. Throws if the founders update hasn't been run in Supabase yet. */
export async function loadFounderRows(): Promise<FounderRow[]> {
  const { data, error } = await createAdminClient().from("founders").select("business_id, kind, claimed_at").order("claimed_at").limit(5000);
  if (error) throw new Error(error.message);
  return (data ?? []) as FounderRow[];
}

/** This shop's founder status and how many spots are left, or null if the table isn't there yet. */
export async function loadFounderStatus(businessId: string): Promise<FounderStatus | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const rows = await loadFounderRows();
    const founders = rows.filter((r) => r.kind === "founder");
    const mine = rows.find((r) => r.business_id === businessId) ?? null;
    return {
      kind: mine?.kind ?? null,
      spot: mine?.kind === "founder" ? spotNumber(mine.claimed_at, founders.map((f) => f.claimed_at)) : null,
      spotsLeft: spotsLeft(founders.length, FOUNDING_SPOTS),
    };
  } catch (e) {
    console.error("founders: couldn't read founders (has supabase-update-9 been run?)", e);
    return null;
  }
}
