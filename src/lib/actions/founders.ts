"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { FOUNDER_DISMISS_COOKIE, FOUNDER_OFFER_OPEN, FOUNDING_SPOTS } from "@/lib/founders";

export type ClaimResult = { error?: string; result?: "founder" | "waitlist" | "full" };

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
