"use server";

import { redirect } from "next/navigation";
import { requireBusiness, requireOwner } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { PLANS, type PlanId } from "@/lib/plans";
import { isAdminUser } from "@/lib/admin-stats";
import { plansClosedMessage, plansOpen, plansOpenLabel } from "@/lib/launch";
import { cleanPromoCode, NO_PROMO_MESSAGE, promoAllowed } from "@/lib/promo";
import { SETUP_SERVICE, setupIncluded } from "@/lib/setup-service";
import { setupOrderFor } from "@/lib/setup-orders";
import { isNativeApp } from "@/lib/native-server";
import { NATIVE_NO_PURCHASE } from "@/lib/native";
import { connectAccountFor, ensurePrice, ensureSetupPrice, stripeReason, isStripeConfigured, onboardingLink, portalConfiguration, stripe, type Period } from "@/lib/stripe";

const NOT_READY = "Billing isn't switched on yet. Add your Stripe keys first (SETUP.md, Stripe section).";

/** Apple rule: nothing is bought inside the iPhone app. The buttons are hidden there; this is the backstop. */
async function blockInApp(hash = "#plan") {
  if (await isNativeApp()) redirect(`/app/settings?err=${encodeURIComponent(NATIVE_NO_PURCHASE)}${hash}`);
}

/** The platform customer (cus_...) that pays for this shop's SideKick plan, from its subscription. */
async function planCustomer(subscriptionId: string | null) {
  if (!subscriptionId) return null;
  try {
    const sub = await stripe().subscriptions.retrieve(subscriptionId);
    return typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  } catch {
    return null;
  }
}

/** The id (promo_...) of an active Stripe promotion code with this exact code, or null. Codes are made in the Stripe dashboard. */
async function findPromotionCode(code: string): Promise<string | null> {
  const list = await stripe().promotionCodes.list({ code, active: true, limit: 1 });
  return list.data[0]?.id ?? null;
}

/** Sends the pro to Stripe Checkout to start (or switch to) a SideKick plan. */
export async function subscribeAction(form: FormData) {
  const { user, business: b } = await requireOwner();
  await blockInApp();
  if (!isStripeConfigured) redirect(`/app/settings?err=${encodeURIComponent(NOT_READY)}`);
  // Plans can't be bought before launch day. Admins (ADMIN_EMAILS) can, to test checkout.
  if (!plansOpen() && !isAdminUser(user)) {
    redirect(`/app/settings?err=${encodeURIComponent(plansClosedMessage(plansOpenLabel()))}#plan`);
  }
  const planId = String(form.get("plan") ?? "") as PlanId;
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) redirect("/app/settings");
  const period: Period = plan.monthly === null || form.get("period") === "yearly" ? "yearly" : "monthly";
  const chairs = Math.min(50, Math.max(1, Math.round(Number(form.get("chairs")) || 1)));
  const promo = cleanPromoCode(form.get("promo"));
  // Optional one-time done-for-you setup, added to the first payment. Elite already includes it.
  const withSetup = form.get("setup") === "on" && !setupIncluded(plan.id);
  if (b.stripe_subscription_id && ["active", "trialing", "past_due"].includes(b.subscription_status)) {
    // Already subscribed: changes happen in the billing portal so nobody pays twice.
    await billingPortalAction();
  }

  let url: string | null = null;
  let bad = "";
  try {
    // Reuse the Stripe customer from an earlier SideKick plan, if any; otherwise Checkout makes one.
    const customer = await planCustomer(b.stripe_subscription_id);
    const items = [{ price: await ensurePrice(plan.id, period), quantity: 1 }];
    if (plan.extraChair && chairs > plan.extraChair.included) {
      items.push({ price: await ensurePrice("extra_chair", period), quantity: chairs - plan.extraChair.included });
    }
    if (withSetup) items.push({ price: await ensureSetupPrice(), quantity: 1 });
    // Elite takes no promo codes at all: refuse a typed one, and Stripe's page gets no "Add promotion code" link.
    const promosOk = promoAllowed(plan.id);
    if (promo && !promosOk) {
      bad = NO_PROMO_MESSAGE;
      throw new Error(bad);
    }
    // A code typed in SideKick is applied up front. With no code, Stripe's page still has an "Add promotion code" link.
    const promotion = promo ? await findPromotionCode(promo) : null;
    if (promo && !promotion) {
      bad = `The promo code "${promo}" isn't valid or has expired. Check the spelling, or leave it blank.`;
      throw new Error(bad);
    }
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      ...(customer ? { customer } : { customer_email: user.email ?? undefined }),
      line_items: items,
      ...(promotion ? { discounts: [{ promotion_code: promotion }] } : promosOk ? { allow_promotion_codes: true } : {}),
      subscription_data: { metadata: { business_id: b.id, plan: plan.id, ...(promotion ? { promo_code: promo! } : {}) } },
      metadata: { kind: "subscription", business_id: b.id, user_id: user.id, plan: plan.id, ...(withSetup ? { setup: "1" } : {}) },
      success_url: `${siteUrl()}/app/settings?billing=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl()}/app/settings`,
    });
    url = session.url;
  } catch (e) {
    if (!bad) console.error("subscribe failed", e);
    const why = stripeReason(e);
    const msg = bad || (why ? `Couldn't open checkout. Stripe said: ${why}` : "Couldn't open checkout. Try again in a minute.");
    redirect(`/app/settings?err=${encodeURIComponent(msg)}${promo ? `&code=${encodeURIComponent(promo)}` : ""}#plan`);
  }
  redirect(url!);
}

/**
 * Buys the done-for-you setup on its own (one-time payment), for pros who skipped it at plan checkout,
 * or before plans open so they're ready on day one.
 */
export async function buySetupAction() {
  const { user, business: b } = await requireOwner();
  await blockInApp("#setup");
  if (!isStripeConfigured) redirect(`/app/settings?err=${encodeURIComponent(NOT_READY)}#setup`);
  if (setupIncluded(b.plan) && ["active", "trialing", "past_due"].includes(b.subscription_status)) {
    redirect(`/app/settings?err=${encodeURIComponent("Setup is already included in SideKick Elite. DM us and we'll get started.")}#setup`);
  }
  if (await setupOrderFor(b.id)) redirect("/app/settings#setup");
  let url: string | null = null;
  try {
    const customer = await planCustomer(b.stripe_subscription_id);
    const session = await stripe().checkout.sessions.create({
      mode: "payment",
      ...(customer ? { customer } : { customer_email: user.email ?? undefined, customer_creation: "always" as const }),
      line_items: [{ price: await ensureSetupPrice(), quantity: 1 }],
      payment_intent_data: { description: `${SETUP_SERVICE.name} for ${b.business_name}`, metadata: { business_id: b.id, sidekick_service: "setup" } },
      metadata: { kind: "setup", setup: "1", business_id: b.id, user_id: user.id, plan: b.plan },
      success_url: `${siteUrl()}/app/settings?setup=success&session_id={CHECKOUT_SESSION_ID}#setup`,
      cancel_url: `${siteUrl()}/app/settings#setup`,
    });
    url = session.url;
  } catch (e) {
    console.error("setup checkout failed", e);
    const why = stripeReason(e);
    redirect(`/app/settings?err=${encodeURIComponent(why ? `Couldn't open checkout. Stripe said: ${why}` : "Couldn't open checkout. Try again in a minute.")}#setup`);
  }
  redirect(url!);
}

/** Opens Stripe's billing page where the pro can change plan, update their card or cancel. */
export async function billingPortalAction() {
  const { business: b } = await requireOwner();
  await blockInApp();
  if (!isStripeConfigured || !b.stripe_subscription_id) redirect("/app/settings");
  let url: string | null = null;
  try {
    const customer = await planCustomer(b.stripe_subscription_id);
    if (!customer) throw new Error("No SideKick plan found for this shop yet.");
    const session = await stripe().billingPortal.sessions.create({
      customer,
      configuration: await portalConfiguration(),
      return_url: `${siteUrl()}/app/settings`,
    });
    url = session.url;
  } catch (e) {
    console.error("portal failed", e);
    const why = stripeReason(e);
    redirect(`/app/settings?err=${encodeURIComponent(why ? `Couldn't open billing. Stripe said: ${why}` : "Couldn't open billing. Try again in a minute.")}`);
  }
  redirect(url!);
}

/** Starts or continues Stripe onboarding so the pro can take deposits. */
export async function connectStripeAction() {
  const { user, business, me } = await requireBusiness();
  if (!isStripeConfigured) redirect(`/app/setup?payerr=${encodeURIComponent(NOT_READY)}#pay`);
  let url: string | null = null;
  try {
    const account = await connectAccountFor(business, me, user.email ?? "");
    url = await onboardingLink(account, siteUrl());
  } catch (e) {
    console.error("stripe connect failed", e);
    // Show Stripe's own reason (e.g. Connect not finished on the platform), never a key.
    const reason = e instanceof Error && e.message ? e.message.replace(/(sk|rk)_(test|live)_\w+/g, "[key]").slice(0, 300) : "";
    redirect(`/app/setup?payerr=${encodeURIComponent(reason ? (reason.startsWith("SideKick") ? reason : `Stripe said: ${reason}`) : "Couldn't open Stripe. Try again in a minute.")}#pay`);
  }
  redirect(url!);
}

