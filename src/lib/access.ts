import type { Business } from "@/lib/types";

/** Stripe subscription states that count as a paid SideKick plan. */
export const PAID_STATUSES = ["active", "trialing", "past_due"];

export function isSubscribed(b: Pick<Business, "subscription_status">) {
  return PAID_STATUSES.includes(b.subscription_status);
}

/**
 * Handles that can take bookings without a plan: your own demo shop, friends, testers.
 * Set FREE_HANDLES in Vercel as a comma list, like "fade-theory,dwayne".
 */
export function freeHandles(env = process.env.FREE_HANDLES) {
  return (env ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
}

/**
 * Can this shop's booking page take new bookings? Pros set up for free, but
 * clients can only book once the shop is on a plan. Without Stripe keys there
 * is no way to pay, so nothing is locked.
 */
export function canTakeBookings(b: Pick<Business, "subscription_status" | "handle">, opts: { stripeOn?: boolean; free?: string[] } = {}) {
  const stripeOn = opts.stripeOn ?? Boolean(process.env.STRIPE_SECRET_KEY);
  if (!stripeOn) return true;
  return isSubscribed(b) || (opts.free ?? freeHandles()).includes(b.handle.toLowerCase());
}
