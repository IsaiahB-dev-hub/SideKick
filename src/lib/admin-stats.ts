// Math for the owner dashboard (/admin). No database or Stripe calls here, so it can be tested.
import { PLANS, shopMonthly, type PlanId } from "./plans";

const DAY = 86400e3;

/**
 * The admin emails from ADMIN_EMAILS (or ADMIN_EMAIL, in case the name was typed singular).
 * Forgiving about how they were pasted: commas, semicolons, spaces or new lines between them,
 * any case, and stray quotes, <angle brackets> or "mailto:" around them.
 */
export function adminEmailList(list: string | undefined = process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL) {
  if (!list) return [];
  return list
    .split(/[\s,;]+/)
    .map((e) => e.trim().replace(/^mailto:/i, "").replace(/^["'<`]+|["'>`]+$/g, "").replace(/^mailto:/i, "").toLowerCase())
    .filter((e) => e.includes("@"));
}

/** True when the email is in ADMIN_EMAILS (comma or space separated, any case). */
export function isAdminEmail(email: string | null | undefined, list: string | undefined) {
  if (!email) return false;
  return adminEmailList(list).includes(email.trim().toLowerCase());
}

/**
 * True for a signed-in SideKick admin: their email is in ADMIN_EMAILS and they've confirmed it.
 * The confirmed check means nobody can get in just by typing an admin's email at sign-up.
 */
export function isAdminUser(user: { email?: string | null; email_confirmed_at?: string | null } | null | undefined, list = process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL) {
  return !!user?.email_confirmed_at && isAdminEmail(user.email, list);
}

/** A SideKick plan subscription, boiled down to what the dashboard needs. Times are ms since 1970. */
export type PlanSub = {
  businessId: string;
  plan: PlanId;
  status: string; // Stripe's status: active, trialing, past_due, canceled, incomplete, unpaid...
  monthlyCents: number; // what it's worth per month after ongoing promo codes (yearly / 12)
  created: number;
  trialStart: number | null;
  trialEnd: number | null;
  endedAt: number | null;
  cancelling: boolean; // still active, but set to end at the end of the period
};

const PAYING = ["active", "past_due"];

/** Monthly value of a subscription's items. Yearly prices count as a twelfth per month. */
export function monthlyCents(items: { unitAmount: number | null; quantity: number | null; interval: string | null; intervalCount?: number | null }[]) {
  let total = 0;
  for (const it of items) {
    const amount = (it.unitAmount ?? 0) * (it.quantity ?? 1);
    const n = Math.max(1, it.intervalCount ?? 1);
    if (it.interval === "year") total += amount / (12 * n);
    else if (it.interval === "month") total += amount / n;
    else if (it.interval === "week") total += (amount * 52) / (12 * n);
    else if (it.interval === "day") total += (amount * 365) / (12 * n);
  }
  return Math.round(total);
}

/** A promo code on a subscription, boiled down. amountOffCents is taken off each bill. */
export type PlanDiscount = { percentOff: number | null; amountOffCents: number | null; duration: string; end: number | null };

/**
 * Monthly value after promo codes that keep applying (like the founding 20% forever).
 * One-time codes ("once") and codes that have run out don't change what a plan brings in going forward.
 * monthsPerBill turns a per-bill amount off into a per-month one (12 for yearly plans).
 */
export function discountedMonthlyCents(monthly: number, discounts: PlanDiscount[], monthsPerBill: number, now: number) {
  let total = monthly;
  for (const d of discounts) {
    if (d.duration === "once") continue;
    if (d.end !== null && d.end <= now) continue;
    if (d.percentOff) total -= (total * d.percentOff) / 100;
    else if (d.amountOffCents) total -= d.amountOffCents / Math.max(1, monthsPerBill);
  }
  return Math.max(0, Math.round(total));
}

/** Monthly value of a plan from plans.ts, for when Stripe isn't connected. */
export function planMonthlyCents(plan: PlanId, period: "monthly" | "yearly", chairs: number) {
  const p = PLANS.find((x) => x.id === plan);
  if (!p) return 0;
  if (period === "yearly" || p.monthly === null) {
    const extra = p.extraChair ? Math.max(0, chairs - p.extraChair.included) * p.extraChair.yearly : 0;
    return Math.round(((p.yearly + extra) * 100) / 12);
  }
  return (p.id === "shop" ? shopMonthly(chairs) : p.monthly) * 100;
}

export function summarizePlans(subs: PlanSub[], now: number) {
  // A shop can have an old cancelled plan and a new one: judge each shop by its newest.
  const latest = new Map<string, PlanSub>();
  for (const s of subs) {
    const cur = latest.get(s.businessId);
    if (!cur || s.created > cur.created) latest.set(s.businessId, s);
  }
  const current = [...latest.values()];
  const paying = current.filter((s) => PAYING.includes(s.status));
  const byPlan = PLANS.map((p) => {
    const mine = paying.filter((s) => s.plan === p.id);
    return { id: p.id, name: p.name, count: mine.length, mrrCents: mine.reduce((t, s) => t + s.monthlyCents, 0) };
  });
  const trials = subs.filter((s) => s.trialStart !== null);
  const trialsOver = trials.filter((s) => s.trialEnd !== null && s.trialEnd <= now);
  const converted = trialsOver.filter((s) => PAYING.includes(s.status) || (s.endedAt !== null && s.trialEnd !== null && s.endedAt > s.trialEnd + DAY));
  return {
    payingCount: paying.length,
    mrrCents: paying.reduce((t, s) => t + s.monthlyCents, 0),
    byPlan,
    pastDue: paying.filter((s) => s.status === "past_due").length,
    trialing: current.filter((s) => s.status === "trialing").length,
    newPaid7d: subs.filter((s) => PAYING.includes(s.status) && s.created >= now - 7 * DAY).length,
    newPaid30d: subs.filter((s) => PAYING.includes(s.status) && s.created >= now - 30 * DAY).length,
    cancelled30d: subs.filter((s) => s.endedAt !== null && s.endedAt >= now - 30 * DAY).length,
    cancelling: paying.filter((s) => s.cancelling).length,
    trialsOver: trialsOver.length,
    trialsConverted: converted.length,
  };
}

/** Counts of timestamps in back-to-back 7-day stretches ending now, oldest first. */
export function weeklyCounts(times: number[], now: number, weeks = 8) {
  const out = Array.from({ length: weeks }, (_, i) => ({ start: now - (weeks - i) * 7 * DAY, count: 0 }));
  for (const t of times) {
    const back = Math.floor((now - t) / (7 * DAY));
    if (t <= now && back < weeks) out[weeks - 1 - back].count++;
  }
  return out;
}

export function countSince(times: number[], now: number, days: number) {
  return times.filter((t) => t > now - days * DAY && t <= now).length;
}
