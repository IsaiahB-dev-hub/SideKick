import "server-only";
import { notFound, redirect } from "next/navigation";
import type Stripe from "stripe";
import { getSession } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStripeConfigured, stripe } from "@/lib/stripe";
import type { Cost, MoneyMove } from "@/lib/command-center";
import { discountedMonthlyCents, isAdminEmail, monthlyCents, planMonthlyCents, type PlanDiscount, type PlanSub } from "@/lib/admin-stats";
import type { PlanId } from "@/lib/plans";

/** Only emails listed in ADMIN_EMAILS may open the owner dashboard. Everyone else sees "not found". */
export async function requireAdmin() {
  const s = await getSession();
  if (!s.supabase || !s.user) redirect("/login?next=/admin");
  if (!isAdminEmail(s.user.email, process.env.ADMIN_EMAILS)) notFound();
  return s.user;
}

type Db = ReturnType<typeof createAdminClient>;

/** Reads every row of a query, 1000 at a time (Supabase returns at most 1000 per request). */
async function all<T>(make: (db: Db) => { range: (a: number, b: number) => PromiseLike<{ data: unknown; error: { message: string } | null }> }, db: Db, cap = 100_000) {
  const out: T[] = [];
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await make(db).range(from, from + 999);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export type AdminBusiness = {
  id: string;
  owner_id: string;
  business_name: string;
  pro_name: string;
  handle: string;
  city: string;
  phone: string;
  plan: PlanId;
  chairs: number;
  billing_period: "monthly" | "yearly";
  subscription_status: string;
  stripe_payments_status: string;
  onboarded_at: string | null;
  created_at: string;
};

export type AdminAppt = { business_id: string; status: string; source: string; deposit_cents: number; deposit_status: string | null; created_at: string; starts_at: string };

export async function loadAdminData() {
  const db = createAdminClient();

  // Everyone who made an account (signed up), from Supabase sign-in.
  const users: { id: string; email: string; created: number }[] = [];
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    users.push(...data.users.map((u) => ({ id: u.id, email: u.email ?? "", created: Date.parse(u.created_at) })));
    if (data.users.length < 1000) break;
  }

  const businesses = await all<AdminBusiness>(
    (d) =>
      d
        .from("businesses")
        .select("id, owner_id, business_name, pro_name, handle, city, phone, plan, chairs, billing_period, subscription_status, stripe_payments_status, onboarded_at, created_at")
        .order("created_at", { ascending: false }),
    db,
  );
  const appts = await all<AdminAppt>(
    (d) => d.from("appointments").select("business_id, status, source, deposit_cents, deposit_status, created_at, starts_at").neq("status", "pending").order("created_at"),
    db,
  );
  const staff = await all<{ business_id: string; active: boolean; user_id: string | null; role: string }>((d) => d.from("staff").select("business_id, active, user_id, role").order("id"), db);

  const { subs, source, stripeError, testMode } = await loadPlanSubs(businesses);
  return { now: Date.now(), users, businesses, appts, staff, subs, source, stripeError, testMode };
}

/** SideKick plan subscriptions: straight from Stripe when it's connected, otherwise from the database. */
async function loadPlanSubs(businesses: AdminBusiness[]) {
  const testMode = (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_") || (process.env.STRIPE_SECRET_KEY ?? "").startsWith("rk_test_");
  if (isStripeConfigured) {
    try {
      const subs: PlanSub[] = [];
      const ids = new Set(businesses.map((b) => b.id));
      for await (const s of stripe().subscriptions.list({ status: "all", limit: 100, expand: ["data.discounts.source.coupon"] })) {
        const businessId = s.metadata?.business_id;
        if (!businessId || !ids.has(businessId)) continue; // not a SideKick plan (or a deleted test shop)
        subs.push(fromStripe(s, businessId));
        if (subs.length >= 10_000) break;
      }
      return { subs, source: "stripe" as const, stripeError: null, testMode };
    } catch (e) {
      console.error("admin: stripe read failed", e);
      return { subs: fromDb(businesses), source: "database" as const, stripeError: e instanceof Error ? e.message.replace(/(sk|rk)_(test|live)_\w+/g, "[key]").slice(0, 200) : "unknown error", testMode };
    }
  }
  return { subs: fromDb(businesses), source: "database" as const, stripeError: null, testMode };
}

function fromStripe(s: Stripe.Subscription, businessId: string): PlanSub {
  const items = s.items.data;
  const base = items.find((i) => i.price.metadata?.sidekick_plan && i.price.metadata.sidekick_plan !== "extra_chair");
  const plan = (base?.price.metadata?.sidekick_plan ?? s.metadata?.plan ?? "solo") as PlanId;
  const ms = (t: number | null | undefined) => (t ? t * 1000 : null);
  return {
    businessId,
    plan,
    status: s.status,
    monthlyCents: discountedMonthlyCents(
      monthlyCents(
        items.map((i) => ({ unitAmount: i.price.unit_amount, quantity: i.quantity ?? 1, interval: i.price.recurring?.interval ?? null, intervalCount: i.price.recurring?.interval_count })),
      ),
      planDiscounts(s),
      base?.price.recurring?.interval === "year" ? 12 * (base.price.recurring.interval_count ?? 1) : (base?.price.recurring?.interval_count ?? 1),
      Date.now(),
    ),
    created: s.created * 1000,
    trialStart: ms(s.trial_start),
    trialEnd: ms(s.trial_end),
    endedAt: ms(s.ended_at),
    cancelling: Boolean(s.cancel_at_period_end || s.cancel_at),
  };
}

/** Promo codes on a subscription (founding discount and the like). Codes Stripe didn't expand are skipped. */
function planDiscounts(s: Stripe.Subscription): PlanDiscount[] {
  const out: PlanDiscount[] = [];
  for (const d of s.discounts ?? []) {
    if (typeof d === "string") continue;
    const c = d.source?.coupon;
    if (!c || typeof c === "string") continue;
    out.push({ percentOff: c.percent_off, amountOffCents: c.amount_off, duration: c.duration, end: d.end ? d.end * 1000 : null });
  }
  return out;
}

/** Without Stripe, use what the database knows: each shop's current plan and status (no history). */
function fromDb(businesses: AdminBusiness[]): PlanSub[] {
  return businesses
    .filter((b) => b.subscription_status && b.subscription_status !== "none")
    .map((b) => ({
      businessId: b.id,
      plan: b.plan,
      status: b.subscription_status,
      monthlyCents: planMonthlyCents(b.plan, b.billing_period, b.chairs),
      created: Date.parse(b.created_at),
      trialStart: null,
      trialEnd: null,
      endedAt: null,
      cancelling: false,
    }));
}

export type SupportRow = {
  id: string;
  email: string;
  name: string;
  business_name: string;
  handle: string;
  topic: string;
  message: string;
  status: "open" | "done";
  created_at: string;
  done_at: string | null;
};

/** Messages pros sent from Help & support, newest first. Throws if the table isn't there yet. */
export async function loadSupportMessages() {
  return all<SupportRow>(
    (d) => d.from("support_messages").select("id, email, name, business_name, handle, topic, message, status, created_at, done_at").order("created_at", { ascending: false }),
    createAdminClient(),
    5000,
  );
}

/**
 * Money in and out of SideKick's own Stripe account over the last `days` days (plan payments, refunds, fees).
 * Pros' deposits go straight to their own Stripe accounts, so they aren't in here.
 * Returns null when Stripe isn't connected; throws when Stripe doesn't answer.
 */
export async function loadMoneyMoves(now: number, days = 31): Promise<MoneyMove[] | null> {
  if (!isStripeConfigured) return null;
  const out: MoneyMove[] = [];
  const gte = Math.floor((now - days * 86400e3) / 1000);
  for await (const t of stripe().balanceTransactions.list({ created: { gte }, limit: 100 })) {
    out.push({ created: t.created * 1000, type: t.type, amountCents: t.amount, feeCents: t.fee });
    if (out.length >= 20_000) break;
  }
  return out;
}

/** The owner's monthly costs (Vercel, Supabase...). Throws if supabase-update-13 hasn't been run. */
export async function loadCosts(): Promise<Cost[]> {
  const { data, error } = await createAdminClient().from("admin_costs").select("id, name, monthly_cents, note, sort").order("sort").order("created_at").limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Cost[];
}
