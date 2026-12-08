import type { Business } from "@/lib/types";
import { PLANS } from "./plans";

const SHOP_INCLUDED_CHAIRS = PLANS.find((p) => p.id === "shop")?.extraChair?.included ?? 2;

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

/**
 * How many people on a shop's team clients can book with. Team members are a Shop plan
 * feature: on any other plan only the owner is bookable (so a shop that drops to Solo
 * doesn't keep its team for free), and on Shop it's the chairs paid for. Free handles
 * and setups without Stripe have no limit.
 */
export function bookableTeamSize(
  b: Pick<Business, "subscription_status" | "handle" | "plan" | "chairs">,
  opts: { stripeOn?: boolean; free?: string[] } = {},
) {
  const stripeOn = opts.stripeOn ?? Boolean(process.env.STRIPE_SECRET_KEY);
  if (!stripeOn || (opts.free ?? freeHandles()).includes(b.handle.toLowerCase())) return Infinity;
  if (b.plan !== "shop" || !isSubscribed(b)) return 1;
  return Math.max(SHOP_INCLUDED_CHAIRS, b.chairs || 0);
}
