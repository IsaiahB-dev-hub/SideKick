import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { FOUNDING_SPOTS, founderDeadline, spotNumber, spotsLeft, type FounderKind, type FounderStatus } from "@/lib/founders";

export type FounderRow = {
  business_id: string;
  kind: FounderKind;
  claimed_at: string;
  code_sent_at: string | null;
  released_at: string | null;
  promoted_at: string | null;
};

/**
 * Every founder and early-list row. Throws if the founders update hasn't been run in Supabase yet.
 * Works before supabase-update-11 is run too (the newer columns just come back empty).
 */
export async function loadFounderRows(): Promise<FounderRow[]> {
  const db = createAdminClient();
  const full = await db.from("founders").select("business_id, kind, claimed_at, code_sent_at, released_at, promoted_at").order("claimed_at").limit(5000);
  if (!full.error) return (full.data ?? []) as FounderRow[];
  const { data, error } = await db.from("founders").select("business_id, kind, claimed_at").order("claimed_at").limit(5000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({ ...(r as Pick<FounderRow, "business_id" | "kind" | "claimed_at">), code_sent_at: null, released_at: null, promoted_at: null }));
}

/** Whether supabase-update-11 (code sent / release) has been run. */
export async function founderStatusReady(): Promise<boolean> {
  const { error } = await createAdminClient().from("founders").select("code_sent_at").limit(1);
  return !error;
}

/** This shop's founder status and how many spots are left, or null if the table isn't there yet. */
export async function loadFounderStatus(businessId: string): Promise<FounderStatus | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const rows = await loadFounderRows();
    const now = Date.now();
    const founders = rows.filter((r) => r.kind === "founder");
    const mine = rows.find((r) => r.business_id === businessId) ?? null;
    const isFounder = mine?.kind === "founder";
    return {
      kind: mine?.kind ?? null,
      spot: isFounder ? spotNumber(mine.claimed_at, founders.map((f) => f.claimed_at)) : null,
      spotsLeft: spotsLeft(founders.length, FOUNDING_SPOTS),
      deadline: isFounder ? founderDeadline(mine.claimed_at) : founderDeadline(now),
      pastDeadline: isFounder && now > founderDeadline(mine.claimed_at),
      codeSent: Boolean(mine?.code_sent_at),
    };
  } catch (e) {
    console.error("founders: couldn't read founders (has supabase-update-9 been run?)", e);
    return null;
  }
}
