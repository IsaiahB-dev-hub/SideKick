"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSession } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStripeConfigured, stripe } from "@/lib/stripe";
import { PHOTO_BUCKET } from "@/lib/photos";
import { PUSH_COOKIE } from "@/lib/push-cookie";

export type DeleteState = { error?: string } | undefined;

/** Deletes every photo file stored for a shop (they live under "<business id>/"). */
async function removeShopPhotos(businessId: string) {
  const db = createAdminClient();
  for (let i = 0; i < 20; i++) {
    const { data } = await db.storage.from(PHOTO_BUCKET).list(businessId, { limit: 1000 });
    if (!data?.length) return;
    await db.storage.from(PHOTO_BUCKET).remove(data.map((f) => `${businessId}/${f.name}`));
    if (data.length < 1000) return;
  }
}

/**
 * Deletes the signed-in pro's account right away (Apple requires this inside the app, guideline 5.1.1(v)).
 * Shop owner: stops the SideKick plan, then deletes the shop with its services, hours, clients, bookings and photos.
 * Team member: removes their login. The shop keeps its own records of past bookings.
 * Kept on purpose: payment records in Stripe and setup-service orders (tax and dispute records), and support messages.
 */
export async function deleteAccountAction(_: DeleteState, form: FormData): Promise<DeleteState> {
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") return { error: "Type DELETE to confirm." };
  const { supabase, user, business, me } = await getSession();
  if (!supabase || !user) redirect("/login");
  const db = createAdminClient();
  const isOwner = !!business && business.owner_id === user.id;

  try {
    if (isOwner && business) {
      // Stop billing first. If Stripe can't cancel, stop here so nobody is charged for a deleted shop.
      const live = ["active", "trialing", "past_due", "incomplete", "unpaid"].includes(business.subscription_status);
      if (business.stripe_subscription_id && live && isStripeConfigured) {
        try {
          await stripe().subscriptions.cancel(business.stripe_subscription_id);
        } catch (e) {
          console.error("delete: cancel plan failed", e);
          return { error: "We couldn't stop your SideKick plan, so nothing was deleted. Try again in a minute, or message us in Help & support." };
        }
      }
      await removeShopPhotos(business.id);
      const { error } = await db.from("businesses").delete().eq("id", business.id);
      if (error) throw error;
    } else if (me) {
      await db.from("staff").update({ active: false }).eq("id", me.id);
    }
    await db.from("push_devices").delete().eq("user_id", user.id);
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw error;
  } catch (e) {
    console.error("delete account failed", e);
    return { error: "Something went wrong while deleting. Message us in Help & support and we'll finish it for you." };
  }
  (await cookies()).delete(PUSH_COOKIE);
  redirect("/login?deleted=1");
}
