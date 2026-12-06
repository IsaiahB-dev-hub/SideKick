import { PLANS } from "./plans";

/** Tidies a typed promo code: trims, upper-cases, keeps letters, digits, - and _. Empty string means no code. */
export function cleanPromoCode(raw: unknown): string {
  return String(raw ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40);
}

/** Whether a promo code can be used on this plan. SideKick Elite takes none. */
export function promoAllowed(planId: string): boolean {
  const plan = PLANS.find((p) => p.id === planId);
  return !!plan && !plan.noPromoCodes;
}

export const NO_PROMO_MESSAGE = "Promo codes can't be used on SideKick Elite. Clear the code to continue, or pick another plan to use it.";
