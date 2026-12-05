import { NextResponse } from "next/server";
import { requireBusiness } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { connectAccountFor, isStripeConfigured, onboardingLink } from "@/lib/stripe";

// Starts (or continues) Stripe onboarding so the pro can take deposits.
// Stripe also sends people back here if an onboarding link expires.
export async function GET() {
  const { user, business, me } = await requireBusiness();
  const back = `${siteUrl()}/app/setup`;
  if (!isStripeConfigured) return NextResponse.redirect(`${back}?err=${encodeURIComponent("Payments aren't switched on yet. Add your Stripe keys first (SETUP.md).")}`);
  try {
    const account = await connectAccountFor(business, me, user.email ?? "");
    return NextResponse.redirect(await onboardingLink(account, siteUrl()));
  } catch (e) {
    console.error("stripe connect failed", e);
    return NextResponse.redirect(`${back}?err=${encodeURIComponent("Couldn't open Stripe. Try again in a minute.")}`);
  }
}
