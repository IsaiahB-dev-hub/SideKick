import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Business, Staff } from "@/lib/types";

/**
 * The signed-in person, their shop, and their own place on the team.
 * Owners and barbers both have a team row (me). Owners can see the whole shop.
 */
export const getSession = cache(async () => {
  await connection(); // always render per request, even before Supabase is set up
  if (!isSupabaseConfigured) return { supabase: null, user: null, business: null, me: null };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, business: null, me: null };
  const { data: meRow } = await supabase.from("staff").select("*").eq("user_id", user.id).eq("active", true).maybeSingle();
  let business: Business | null = null;
  if (meRow) {
    const { data } = await supabase.from("businesses").select("*").eq("id", meRow.business_id).maybeSingle();
    business = (data as Business | null) ?? null;
  } else {
    const { data } = await supabase.from("businesses").select("*").eq("owner_id", user.id).maybeSingle();
    business = (data as Business | null) ?? null;
  }
  return { supabase, user, business, me: (meRow as Staff | null) ?? null };
});

/** For pro pages: sends signed-out visitors to sign in, and new pros to setup. */
export async function requireBusiness() {
  const s = await getSession();
  if (!s.supabase || !s.user) redirect("/login");
  if (!s.business || !s.business.onboarded_at) redirect("/onboarding");
  // A shop without a team row means the newest database update hasn't been run yet.
  if (!s.me) redirect("/update-needed");
  const isOwner = s.me.role === "owner";
  return { supabase: s.supabase, user: s.user, business: s.business, me: s.me, isOwner };
}

/** For owner-only pages and actions. */
export async function requireOwner() {
  const s = await requireBusiness();
  if (!s.isOwner) redirect("/app");
  return s;
}

/** Everyone on the shop's team, owner first. */
export async function loadTeam(supabase: NonNullable<Awaited<ReturnType<typeof getSession>>["supabase"]>, businessId: string, opts: { includeInactive?: boolean } = {}) {
  let q = supabase.from("staff").select("*").eq("business_id", businessId);
  if (!opts.includeInactive) q = q.eq("active", true);
  const { data } = await q.order("sort").order("created_at");
  const team = (data ?? []) as Staff[];
  return team.sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : 0));
}

/** The link someone shares: the shop link for the owner, their own page for a barber. */
export function myLinkPath(b: Pick<Business, "handle">, s: Pick<Staff, "slug" | "role">) {
  return s.role === "owner" ? `/${b.handle}` : `/${b.handle}/${s.slug}`;
}
