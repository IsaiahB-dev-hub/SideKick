import "server-only";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLANS, type PlanId } from "@/lib/plans";
import { SETUP_SERVICE } from "@/lib/setup-service";
import type { Business, Staff } from "@/lib/types";

export const isStripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);

let client: Stripe | null = null;

/** Server-only Stripe client. */
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is missing. See SETUP.md, Stripe section.");
  if (!client) {
    client = new Stripe(process.env.STRIPE_SECRET_KEY, {
      appInfo: { name: "SideKick" },
      // Only used by automated tests that point at a local fake Stripe.
      ...(process.env.STRIPE_API_HOST
        ? { host: process.env.STRIPE_API_HOST, port: Number(process.env.STRIPE_API_PORT || 443), protocol: (process.env.STRIPE_API_PROTOCOL as "http" | "https") || "https" }
        : {}),
    });
  }
  return client;
}

// ---------------------------------------------------------------------------
// Connected accounts (Accounts v2). One per business: it receives deposits and
// no-show fees directly (the pro is the merchant, Stripe charges its own fees,
// SideKick takes nothing), and it's also the customer that pays for the plan.
// ---------------------------------------------------------------------------

function newAccount(email: string, displayName: string, metadata: Record<string, string>) {
  return stripe().v2.core.accounts.create({
    contact_email: email,
    display_name: displayName,
    dashboard: "full",
    identity: { country: "us" },
    configuration: {
      customer: {},
      merchant: { capabilities: { card_payments: { requested: true } } },
    },
    defaults: {
      currency: "usd",
      responsibilities: { fees_collector: "stripe", losses_collector: "stripe" },
      locales: ["en-US"],
    },
    metadata,
  });
}

export async function ensureStripeAccount(b: Business, email: string) {
  if (b.stripe_account_id) return b.stripe_account_id;
  const account = await newAccount(email, b.business_name, { business_id: b.id });
  const db = createAdminClient();
  // Only set it if nobody else did in the meantime (double tap).
  const { data, error } = await db
    .from("businesses")
    .update({ stripe_account_id: account.id, stripe_payments_status: "pending" })
    .eq("id", b.id)
    .is("stripe_account_id", null)
    .select("stripe_account_id")
    .maybeSingle();
  if (error) throw new Error(dbHint(error.message));
  if (data?.stripe_account_id) return data.stripe_account_id as string;
  const { data: again, error: readError } = await db.from("businesses").select("stripe_account_id").eq("id", b.id).maybeSingle();
  if (readError || !again?.stripe_account_id) throw new Error(dbHint(readError?.message ?? "the shop wasn't found with the secret key"));
  return again.stripe_account_id as string;
}

/** A barber's own Stripe account, for shops where each barber takes their own deposits. */
export async function ensureStaffStripeAccount(st: Staff, b: Business, email: string) {
  if (st.stripe_account_id) return st.stripe_account_id;
  const account = await newAccount(email || st.email, `${st.name} at ${b.business_name}`, { business_id: b.id, staff_id: st.id });
  const db = createAdminClient();
  const { data, error } = await db
    .from("staff")
    .update({ stripe_account_id: account.id, stripe_payments_status: "pending" })
    .eq("id", st.id)
    .is("stripe_account_id", null)
    .select("stripe_account_id")
    .maybeSingle();
  if (error) throw new Error(dbHint(error.message));
  if (data?.stripe_account_id) return data.stripe_account_id as string;
  const { data: again } = await db.from("staff").select("stripe_account_id").eq("id", st.id).maybeSingle();
  if (!again?.stripe_account_id) throw new Error("SideKick couldn't save your Stripe account. Try again.");
  return again.stripe_account_id as string;
}

/** Stripe's own reason for a failure, safe to show (keys scrubbed). */
export function stripeReason(e: unknown) {
  const err = e as { message?: string; code?: string; type?: string; raw?: { message?: string } } | null;
  const parts = [err?.message || err?.raw?.message, err?.code, err?.type].filter(Boolean);
  const m = parts.length ? parts.join(" / ") : String(e ?? "unknown error");
  return m.replace(/(sk|rk|whsec)_(test|live)?_?\w+/g, "[key]").slice(0, 300);
}

/** Database errors here almost always mean the server key in Vercel is wrong. */
function dbHint(msg: string) {
  if (/column|schema cache|does not exist/i.test(msg))
    return `SideKick's database is missing the payments update (${msg}). Run the newest SQL file in Supabase's SQL Editor, then try again.`;
  return `SideKick couldn't save your Stripe account (${msg}). Check that SUPABASE_SECRET_KEY in Vercel is the Supabase secret key (starts with sb_secret_), then redeploy.`;
}

export async function onboardingLink(accountId: string, siteUrl: string) {
  const link = await stripe().v2.core.accountLinks.create({
    account: accountId,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        refresh_url: `${siteUrl}/app/stripe/connect`,
        return_url: `${siteUrl}/app/setup?stripe=return`,
      },
    },
  });
  return link.url;
}

/** Reads whether the pro can take card payments yet, and saves it. */
async function accountStatus(accountId: string) {
  const acct = await stripe().v2.core.accounts.retrieve(accountId, { include: ["configuration.merchant"] });
  const s = acct.configuration?.merchant?.capabilities?.card_payments?.status;
  return s === "active" ? ("active" as const) : s === "restricted" || s === "unsupported" ? ("restricted" as const) : ("pending" as const);
}

export async function refreshPaymentsStatus(b: Pick<Business, "id" | "stripe_account_id">) {
  if (!b.stripe_account_id) return "none" as const;
  const status = await accountStatus(b.stripe_account_id);
  await createAdminClient().from("businesses").update({ stripe_payments_status: status }).eq("id", b.id);
  return status;
}

export async function refreshStaffPaymentsStatus(st: Pick<Staff, "id" | "stripe_account_id">) {
  if (!st.stripe_account_id) return "none" as const;
  const status = await accountStatus(st.stripe_account_id);
  await createAdminClient().from("staff").update({ stripe_payments_status: status }).eq("id", st.id);
  return status;
}

export function canTakePayments(b: Pick<Business, "stripe_account_id" | "stripe_payments_status">) {
  return isStripeConfigured && !!b.stripe_account_id && b.stripe_payments_status === "active";
}

// ---------------------------------------------------------------------------
// SideKick plans. Prices live in plans.ts; Stripe prices are found by lookup key
// and created automatically the first time, so nobody has to type them in Stripe.
// ---------------------------------------------------------------------------

export type Period = "monthly" | "yearly";

export function lookupKey(plan: PlanId | "extra_chair", period: Period) {
  return `sidekick_${plan}_${period}`;
}

const PRODUCT_NAMES: Record<PlanId | "extra_chair", string> = {
  solo: "SideKick Solo",
  pro: "SideKick Pro",
  shop: "SideKick Shop",
  elite: "SideKick Elite",
  extra_chair: "SideKick extra chair",
};

function amountFor(plan: PlanId | "extra_chair", period: Period) {
  if (plan === "extra_chair") {
    const x = PLANS.find((p) => p.id === "shop")!.extraChair!;
    return (period === "monthly" ? x.monthly : x.yearly) * 100;
  }
  const p = PLANS.find((x) => x.id === plan)!;
  const dollars = period === "monthly" ? p.monthly : p.yearly;
  if (dollars === null) throw new Error(`${p.name} isn't sold ${period}`);
  return dollars * 100;
}

/** Stripe tax code: Software as a service, business use. */
const SAAS_TAX_CODE = "txcd_10103001";

let taxCache: { on: boolean; at: number } | null = null;
/**
 * True once Stripe Tax is switched on in the Stripe Dashboard (head office address saved, status "active").
 * Until then SideKick's own checkouts run without tax, exactly as before, so nothing breaks while it's being set up.
 * Only for SideKick's own sales (plans, extra chairs, setup); client deposits to pros never get tax added here.
 */
export async function stripeTaxOn(): Promise<boolean> {
  if (taxCache && Date.now() - taxCache.at < 5 * 60_000) return taxCache.on;
  let on = false;
  try {
    on = (await stripe().tax.settings.retrieve()).status === "active";
  } catch (e) {
    console.error("stripe tax settings check failed", e);
  }
  taxCache = { on, at: Date.now() };
  return on;
}

/** Checkout options that add sales tax on top of the price, worked out from the buyer's billing address. */
export async function checkoutTaxOptions(hasCustomer: boolean) {
  if (!(await stripeTaxOn())) return {};
  return {
    automatic_tax: { enabled: true },
    billing_address_collection: "required" as const,
    // An existing customer's address is saved from what they type, so renewals are taxed the same way.
    ...(hasCustomer ? { customer_update: { address: "auto" as const, name: "auto" as const } } : {}),
  };
}

/** Prices made before tax was set up have no tax behavior yet; Stripe lets us set it once. Tax is added on top. */
async function makeTaxExclusive(price: Stripe.Price) {
  if (price.tax_behavior && price.tax_behavior !== "unspecified") return;
  try {
    await stripe().prices.update(price.id, { tax_behavior: "exclusive" });
  } catch (e) {
    console.error("price tax behavior update failed", price.id, e);
  }
}

export async function ensurePrice(plan: PlanId | "extra_chair", period: Period) {
  const key = lookupKey(plan, period);
  const amount = amountFor(plan, period);
  const s = stripe();
  const found = await s.prices.list({ lookup_keys: [key], active: true, limit: 1, expand: ["data.product"] });
  const existing = found.data[0];
  if (existing) {
    // Older products were made without a tax code, which Stripe Tax / Managed Payments require.
    const p = existing.product as Stripe.Product;
    if (typeof p === "object" && !p.tax_code) await s.products.update(p.id, { tax_code: SAAS_TAX_CODE });
  }
  if (existing && existing.unit_amount === amount) {
    await makeTaxExclusive(existing);
    return existing.id;
  }
  // Price changed in plans.ts (or first run): make a new price and move the lookup key to it.
  const product = existing
    ? (typeof existing.product === "string" ? existing.product : existing.product.id)
    : (await s.products.create({ name: PRODUCT_NAMES[plan], tax_code: SAAS_TAX_CODE, metadata: { sidekick_plan: plan } })).id;
  const price = await s.prices.create({
    product,
    currency: "usd",
    unit_amount: amount,
    recurring: { interval: period === "monthly" ? "month" : "year" },
    tax_behavior: "exclusive",
    lookup_key: key,
    transfer_lookup_key: true,
    metadata: { sidekick_plan: plan, period },
  });
  return price.id;
}

/** Billing portal settings for SideKick, created once. */
export async function portalConfiguration() {
  const s = stripe();
  const list = await s.billingPortal.configurations.list({ active: true, limit: 20 });
  const ours = list.data.find((c) => c.metadata?.app === "sidekick");
  if (ours) {
    // Older settings didn't let pros fix their billing address, which sales tax is based on.
    if (!ours.features.customer_update?.enabled) {
      await s.billingPortal.configurations
        .update(ours.id, { features: { customer_update: { enabled: true, allowed_updates: ["address", "name", "email"] } } })
        .catch((e) => console.error("portal config update failed", e));
    }
    return ours.id;
  }
  const c = await s.billingPortal.configurations.create({
    business_profile: { headline: "Manage your SideKick plan" },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["address", "name", "email"] },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
    metadata: { app: "sidekick" },
  });
  return c.id;
}

/** Copies a Stripe subscription's state onto the business. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const businessId = sub.metadata?.business_id;
  if (!businessId) return;
  const items = sub.items.data;
  const base = items.find((i) => i.price.metadata?.sidekick_plan && i.price.metadata.sidekick_plan !== "extra_chair");
  const extra = items.find((i) => i.price.metadata?.sidekick_plan === "extra_chair");
  const plan = (base?.price.metadata?.sidekick_plan ?? sub.metadata.plan ?? "solo") as PlanId;
  const period: Period = base?.price.recurring?.interval === "year" ? "yearly" : "monthly";
  const live = ["active", "trialing", "past_due"].includes(sub.status);
  const included = PLANS.find((p) => p.id === "shop")!.extraChair!.included;
  await createAdminClient()
    .from("businesses")
    .update({
      plan: live ? plan : "solo",
      billing_period: period,
      chairs: plan === "shop" ? included + (extra?.quantity ?? 0) : 1,
      stripe_subscription_id: sub.id,
      subscription_status: sub.status,
    })
    .eq("id", businessId);
}

/**
 * The Stripe account the signed-in person sets up: the shop's for the owner,
 * their own for a barber (only when the shop lets each barber take their own payments).
 */
export async function connectAccountFor(b: Business, me: Staff, email: string) {
  if (me.role === "owner") return ensureStripeAccount(b, email);
  if (b.payments_mode === "shop") throw new Error("SideKick: Your shop collects deposits on its own Stripe account, so you don't need to connect one.");
  return ensureStaffStripeAccount(me, b, email);
}

/**
 * Keeps the Shop plan's chair count in step with the team: 2 chairs are included,
 * each extra active team member is one extra chair on the subscription (prorated by Stripe).
 * Returns the chair count now billed, or null when there's no Shop subscription to change.
 */
export async function syncChairs(b: Pick<Business, "id" | "plan" | "stripe_subscription_id" | "subscription_status">, activeCount: number) {
  if (!isStripeConfigured || b.plan !== "shop" || !b.stripe_subscription_id || !["active", "trialing", "past_due"].includes(b.subscription_status)) return null;
  const included = PLANS.find((p) => p.id === "shop")!.extraChair!.included;
  const extra = Math.max(0, activeCount - included);
  const s = stripe();
  const sub = await s.subscriptions.retrieve(b.stripe_subscription_id);
  const item = sub.items.data.find((i) => i.price.metadata?.sidekick_plan === "extra_chair");
  const base = sub.items.data.find((i) => i.price.metadata?.sidekick_plan && i.price.metadata.sidekick_plan !== "extra_chair");
  const period: Period = base?.price.recurring?.interval === "year" ? "yearly" : "monthly";
  if ((item?.quantity ?? 0) === extra) return included + extra;
  const items = item
    ? [extra ? { id: item.id, quantity: extra } : { id: item.id, deleted: true }]
    : [{ price: await ensurePrice("extra_chair", period), quantity: extra }];
  const updated = await s.subscriptions.update(sub.id, { items, proration_behavior: "create_prorations" });
  await syncSubscription(updated);
  return included + extra;
}

// ---------------------------------------------------------------------------
// Done-for-you setup: a one-time price, found by lookup key and made the first time
// (same idea as the plans), so nothing has to be typed into Stripe.
// ---------------------------------------------------------------------------

/** Stripe tax code: General services. */
const SERVICES_TAX_CODE = "txcd_20030000";

export async function ensureSetupPrice() {
  const key = SETUP_SERVICE.lookupKey;
  const amount = SETUP_SERVICE.price * 100;
  const s = stripe();
  const found = await s.prices.list({ lookup_keys: [key], active: true, limit: 1 });
  const existing = found.data[0];
  if (existing && existing.unit_amount === amount && !existing.recurring) {
    await makeTaxExclusive(existing);
    return existing.id;
  }
  const product = existing
    ? typeof existing.product === "string"
      ? existing.product
      : existing.product.id
    : (await s.products.create({ name: "SideKick done-for-you setup", tax_code: SERVICES_TAX_CODE, metadata: { sidekick_service: "setup" } })).id;
  const price = await s.prices.create({
    product,
    currency: "usd",
    unit_amount: amount,
    tax_behavior: "exclusive",
    lookup_key: key,
    transfer_lookup_key: true,
    metadata: { sidekick_service: "setup" },
  });
  return price.id;
}
