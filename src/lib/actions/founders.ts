"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin";
import { FOUNDER_DISMISS_COOKIE, FOUNDER_OFFER_OPEN, FOUNDING_SPOTS } from "@/lib/founders";

export type ClaimResult = { error?: string; result?: "founder" | "waitlist" | "released" | "full" };

/** Claims a founding spot for this shop, or joins the early list once the spots are gone. */
export async function claimFoundingSpotAction(_prev: ClaimResult, form: FormData): Promise<ClaimResult> {
  const { business } = await requireOwner();
  if (!FOUNDER_OFFER_OPEN) return { error: "Founding spots are closed." };
  const waitlist = form.get("waitlist") === "1";
  const { data, error } = await createAdminClient().rpc("claim_founding_spot", { p_business: business.id, p_cap: FOUNDING_SPOTS, p_waitlist: waitlist });
  if (error) {
    console.error("founders: claim failed", error);
    return { error: "Couldn't save that. Try again in a minute." };
  }
  // A pro who claims wants to see the confirmation, even if they closed the banner on another phone.
  (await cookies()).delete(FOUNDER_DISMISS_COOKIE);
  revalidatePath("/app", "layout");
  return { result: data as ClaimResult["result"] };
}

/** Hides the banner on this phone or computer. */
export async function hideFounderBannerAction() {
  await requireOwner();
  (await cookies()).set(FOUNDER_DISMISS_COOKIE, "1", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  revalidatePath("/app", "layout");
}

export type AdminFounderResult = { error?: string; note?: string };

const isId = (v: unknown) => /^[0-9a-f-]{36}$/i.test(String(v ?? ""));
const NEEDS_UPDATE = "Run supabase-update-11-founder-status.sql in Supabase first, then try again.";

/** Owner dashboard: mark that a founder's code was sent (or undo it). */
export async function markFounderCodeSentAction(_prev: AdminFounderResult, form: FormData): Promise<AdminFounderResult> {
  await requireAdmin();
  const id = form.get("business");
  if (!isId(id)) return { error: "Unknown shop." };
  const sent = form.get("sent") === "1";
  const { error } = await createAdminClient()
    .from("founders")
    .update({ code_sent_at: sent ? new Date().toISOString() : null })
    .eq("business_id", String(id))
    .eq("kind", "founder");
  if (error) {
    console.error("founders: mark code sent failed", error);
    return { error: /code_sent_at/.test(error.message) ? NEEDS_UPDATE : "Couldn't save that. Try again." };
  }
  revalidatePath("/admin", "layout");
  return {};
}

/** Owner dashboard: give up a founder's spot and move the first pro on the early list into it. */
export async function releaseFoundingSpotAction(_prev: AdminFounderResult, form: FormData): Promise<AdminFounderResult> {
  await requireAdmin();
  const id = form.get("business");
  if (!isId(id)) return { error: "Unknown shop." };
  const db = createAdminClient();
  const { data, error } = await db.rpc("release_founding_spot", { p_business: String(id), p_cap: FOUNDING_SPOTS });
  if (error) {
    console.error("founders: release failed", error);
    return { error: /release_founding_spot|function/.test(error.message) ? NEEDS_UPDATE : "Couldn't release that spot. Try again." };
  }
  revalidatePath("/admin", "layout");
  if (!data) return { note: "Spot released. Nobody was on the early list, so it's open for the next pro who claims it." };
  const { data: b } = await db.from("businesses").select("business_name").eq("id", data as string).maybeSingle();
  const name = (b as { business_name?: string } | null)?.business_name ?? "The next pro";
  return { note: `Spot released. ${name} moved up from the early list. Send them a DM so they know.` };
}
