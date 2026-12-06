// The owner's daily command center (/admin): turns the day's numbers into money tiles and
// short status reports from five "agents" (Sales, Support, Finance, Marketing, Ops).
// The agents are plain rules on the numbers, no AI service. No database or Stripe calls
// here, so everything can be tested.
import { money } from "./money";

const DAY = 86400e3;

/** One Stripe balance transaction on SideKick's own account (plan payments, refunds), boiled down. */
export type MoneyMove = { created: number; type: string; amountCents: number; feeCents: number };

export type Revenue = {
  todayCents: number;
  d7Cents: number;
  d30Cents: number;
  /** Stripe's fees over the last 30 days. */
  feesD30Cents: number;
  /** Refunds over the last 30 days, as a positive number. */
  refundsD30Cents: number;
  /** Money in per day, oldest first, for the little chart. */
  daily: { day: string; cents: number }[];
};

const IN_TYPES = new Set(["charge", "payment"]);
const REFUND_TYPES = new Set(["refund", "payment_refund", "payment_failure_refund"]);

/**
 * Adds up plan revenue. `today` is the owner's calendar day ("2026-12-06") and `dayOf` turns a time into
 * the owner's calendar day, so "today" means today in Arizona, not in UTC.
 * Revenue = payments minus refunds, before Stripe fees (fees are shown on their own).
 */
export function summarizeRevenue(moves: MoneyMove[], now: number, today: string, dayOf: (t: number) => string, days = 14): Revenue {
  let todayCents = 0, d7 = 0, d30 = 0, fees = 0, refunds = 0;
  const daily = new Map<string, number>();
  const order: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = dayOf(now - i * DAY);
    if (!daily.has(d)) {
      daily.set(d, 0);
      order.push(d);
    }
  }
  for (const m of moves) {
    if (m.created > now) continue;
    const isIn = IN_TYPES.has(m.type);
    const isRefund = REFUND_TYPES.has(m.type);
    if (!isIn && !isRefund) continue;
    const amount = m.amountCents; // refunds already come in as negative amounts
    const age = now - m.created;
    if (age <= 30 * DAY) {
      d30 += amount;
      fees += m.feeCents;
      if (isRefund) refunds += -amount;
    }
    if (age <= 7 * DAY) d7 += amount;
    const d = dayOf(m.created);
    if (d === today) todayCents += amount;
    if (daily.has(d)) daily.set(d, daily.get(d)! + amount);
  }
  return {
    todayCents,
    d7Cents: d7,
    d30Cents: d30,
    feesD30Cents: fees,
    refundsD30Cents: refunds,
    daily: order.map((day) => ({ day, cents: daily.get(day)! })),
  };
}

export type RangeDays = 7 | 30 | 90;
export const RANGES: RangeDays[] = [7, 30, 90];

export function parseRange(v: string | undefined): RangeDays {
  const n = Number(v);
  return n === 7 || n === 90 ? n : 30;
}

export type RangeMoney = {
  days: RangeDays;
  totalCents: number;
  feesCents: number;
  refundsCents: number;
  /** The same number of days just before, for "vs last period". */
  prevTotalCents: number;
  /** Daily bars for 7 and 30 days, weekly bars for 90. Oldest first. */
  bars: { label: string; cents: number }[];
};

/** Money in over the chosen range (payments minus refunds, before fees), with bars and the period before. */
export function summarizeRange(moves: MoneyMove[], now: number, days: RangeDays, dayOf: (t: number) => string): RangeMoney {
  const step = days === 90 ? 7 : 1;
  const count = Math.ceil(days / step);
  const bars = Array.from({ length: count }, (_, i) => {
    const end = now - (count - 1 - i) * step * DAY;
    const d = dayOf(end);
    return { label: step === 1 ? String(Number(d.slice(8))) : `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`, cents: 0 };
  });
  let total = 0, fees = 0, refunds = 0, prev = 0;
  for (const m of moves) {
    const isIn = IN_TYPES.has(m.type);
    const isRefund = REFUND_TYPES.has(m.type);
    if ((!isIn && !isRefund) || m.created > now) continue;
    const age = now - m.created;
    if (age < days * DAY) {
      total += m.amountCents;
      fees += m.feeCents;
      if (isRefund) refunds += -m.amountCents;
      const back = Math.floor(age / (step * DAY));
      const i = count - 1 - back;
      if (i >= 0) bars[i].cents += m.amountCents;
    } else if (age < 2 * days * DAY) {
      prev += m.amountCents;
    }
  }
  return { days, totalCents: total, feesCents: fees, refundsCents: refunds, prevTotalCents: prev, bars };
}

/** "+12%" / "−5%" / "new" compared with the period before. */
export function changeLabel(now: number, before: number) {
  if (!before) return now > 0 ? "new" : "–";
  const p = Math.round(((now - before) / Math.abs(before)) * 100);
  return `${p >= 0 ? "+" : "−"}${Math.abs(p)}%`;
}

export type Cost = { id: string; name: string; monthly_cents: number; note: string; sort: number };

export function totalSpend(costs: Cost[]) {
  return costs.reduce((t, c) => t + Math.max(0, c.monthly_cents || 0), 0);
}

export type Mood = "good" | "busy" | "needs";

export type Agent = {
  id: "sales" | "support" | "finance" | "marketing" | "ops";
  name: string;
  role: string;
  mood: Mood;
  /** One line: what the agent would tell you first. */
  headline: string;
  /** A few short facts behind it. */
  lines: string[];
  /** Where to go to act on it. */
  action?: { label: string; href: string };
  /** Things only you can do today. Shown in "Needs you today". */
  todos: string[];
};

export type AgentInput = {
  now: number;
  plansOpenAt: number;
  testMode: boolean;
  /** Stripe couldn't be read, or isn't connected. */
  revenue: Revenue | null;
  mrrCents: number;
  paying: number;
  newPaid7d: number;
  cancelled30d: number | null;
  cancelling: number | null;
  pastDue: number;
  signupsToday: number;
  signups7d: number;
  signupsPrev7d: number;
  totalSignups: number;
  finishedSetup: number;
  /** Signed up more than 2 days ago but never finished setup. */
  stuckInSetup: number;
  foundersReady: boolean;
  foundersTaken: number;
  foundingSpots: number;
  earlyList: number;
  /** Founders whose code hasn't been sent yet. */
  codesToSend: number;
  foundersPastDeadline: number;
  supportReady: boolean;
  openSupport: number;
  /** Age of the oldest open support message, in hours (0 when none). */
  oldestOpenHours: number;
  costsReady: boolean;
  spendCents: number;
  /** Costs still at $0. */
  costsAtZero: number;
  bookingsToday: number;
  bookings7d: number;
  depositsTodayCents: number;
  /** Shops that finished setup but haven't turned on card payments. */
  shopsWithoutPayments: number;
  liveShops: number;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function daysUntil(t: number, now: number) {
  return Math.max(0, Math.ceil((t - now) / DAY));
}

function sales(i: AgentInput): Agent {
  const open = i.now >= i.plansOpenAt;
  const todos: string[] = [];
  const lines = [
    `${plural(i.signupsToday, "signup")} today, ${i.signups7d} this week${i.signupsPrev7d ? ` (${i.signupsPrev7d} the week before)` : ""}`,
    `${plural(i.paying, "paying member")}, +${i.newPaid7d} this week`,
    `${i.finishedSetup} of ${i.totalSignups} finished setup`,
  ];
  if (i.stuckInSetup) todos.push(`Nudge ${plural(i.stuckInSetup, "pro")} who started setup and stopped`);
  let headline: string;
  let mood: Mood = "good";
  if (!open) {
    headline = i.signupsToday ? `${plural(i.signupsToday, "new signup")} today. Plans open in ${plural(daysUntil(i.plansOpenAt, i.now), "day")}.` : `Warming up leads. Plans open in ${plural(daysUntil(i.plansOpenAt, i.now), "day")}.`;
    mood = i.signupsToday ? "good" : "busy";
  } else if (i.newPaid7d) {
    headline = `${plural(i.newPaid7d, "new paying member")} this week. Keep it rolling.`;
  } else {
    headline = "No new paying members this week. Time to follow up with leads.";
    mood = "needs";
    todos.push("Follow up with signups who haven't picked a plan");
  }
  if (todos.length && mood === "good") mood = "busy";
  return { id: "sales", name: "Ace", role: "Sales", mood, headline, lines, action: { label: "See sales", href: "?tab=sales" }, todos };
}

function support(i: AgentInput): Agent {
  if (!i.supportReady) {
    return { id: "support", name: "Pip", role: "Support", mood: "needs", headline: "My inbox isn't set up yet.", lines: ["Run supabase-update-10-support.sql in Supabase"], todos: ["Run the support inbox SQL (update 10)"] };
  }
  if (!i.openSupport) {
    return { id: "support", name: "Pip", role: "Support", mood: "good", headline: "Inbox zero. Nobody is waiting on you.", lines: ["Instagram DMs go to @sidekickbooking"], action: { label: "Support", href: "?tab=support" }, todos: [] };
  }
  const slow = i.oldestOpenHours >= 24;
  const waited = i.oldestOpenHours >= 24 ? plural(Math.floor(i.oldestOpenHours / 24), "day") : i.oldestOpenHours >= 1 ? plural(Math.floor(i.oldestOpenHours), "hour") : "under an hour";
  return {
    id: "support",
    name: "Pip",
    role: "Support",
    mood: "needs",
    headline: `${plural(i.openSupport, "pro")} waiting on a reply.`,
    lines: [`Oldest has waited ${waited}`, slow ? "Try to answer within a day" : "You're still inside a day"],
    action: { label: "Reply now", href: "?tab=support" },
    todos: [`Answer ${plural(i.openSupport, "support message")}`],
  };
}

function finance(i: AgentInput): Agent {
  const todos: string[] = [];
  const lines: string[] = [];
  if (!i.costsReady) todos.push("Run supabase-update-13-costs.sql to track spend");
  else if (i.costsAtZero) todos.push(`Fill in ${plural(i.costsAtZero, "monthly cost")} still at $0`);
  if (i.pastDue) todos.push(`${plural(i.pastDue, "member")} with a failed payment`);
  if (i.testMode) lines.push("Stripe is in test mode: these are test payments");
  if (!i.revenue) {
    return { id: "finance", name: "Penny", role: "Finance", mood: "needs", headline: "I can't see Stripe right now, so revenue is missing.", lines: [...lines, `MRR ${money(i.mrrCents)} from the database`], todos };
  }
  const profit = i.revenue.d30Cents - i.revenue.feesD30Cents - i.spendCents;
  lines.push(`MRR ${money(i.mrrCents)}, ${money(i.mrrCents * 12)} a year`);
  lines.push(`Last 30 days: ${money(i.revenue.d30Cents)} in, ${money(i.spendCents + i.revenue.feesD30Cents)} out`);
  if (i.cancelled30d) lines.push(`${plural(i.cancelled30d, "cancellation")} in 30 days`);
  const headline = i.revenue.todayCents
    ? `${money(i.revenue.todayCents)} came in today.`
    : profit >= 0
      ? `Up ${money(profit)} over the last 30 days.`
      : `Down ${money(-profit)} over the last 30 days. Normal before launch.`;
  const mood: Mood = i.pastDue || (i.costsReady && i.costsAtZero) || !i.costsReady ? "busy" : profit >= 0 ? "good" : "busy";
  return { id: "finance", name: "Penny", role: "Finance", mood, headline, lines, action: { label: "Edit costs", href: "?tab=money#spend" }, todos };
}

function marketing(i: AgentInput): Agent {
  const todos: string[] = [];
  const open = i.now >= i.plansOpenAt;
  if (!i.foundersReady) {
    return { id: "marketing", name: "Blaze", role: "Marketing", mood: "needs", headline: "Founding spots aren't set up yet.", lines: ["Run supabase-update-9-founders.sql"], todos: ["Run the founders SQL (update 9)"] };
  }
  const left = Math.max(0, i.foundingSpots - i.foundersTaken);
  const lines = [`${i.foundersTaken} of ${i.foundingSpots} founding spots claimed${i.earlyList ? `, ${i.earlyList} on the early list` : ""}`];
  const trend = i.signups7d - i.signupsPrev7d;
  lines.push(trend > 0 ? `Signups up ${trend} on last week` : trend < 0 ? `Signups down ${-trend} on last week` : "Signups level with last week");
  let headline: string;
  if (left === 0) {
    headline = "Founding spots are full. Time for the \"25 more\" post?";
    todos.push("Decide on opening more founding spots");
  } else if (!open) {
    headline = `${plural(left, "founding spot")} left. Post today so the comments keep coming.`;
    todos.push("Post or story about founding spots (comment FOUNDER)");
  } else {
    headline = `${plural(left, "founding spot")} left. Plans are open: push the founder code.`;
  }
  if (open && i.codesToSend) todos.push(`Send ${plural(i.codesToSend, "founder")} their code`);
  if (i.foundersPastDeadline) todos.push(`${plural(i.foundersPastDeadline, "founder")} past their start date: release the spot?`);
  return { id: "marketing", name: "Blaze", role: "Marketing", mood: todos.length ? "busy" : "good", headline, lines, action: { label: "Founders", href: "?tab=sales" }, todos };
}

function ops(i: AgentInput): Agent {
  const todos: string[] = [];
  const lines = [
    `${plural(i.bookingsToday, "booking")} on the calendar today, ${i.bookings7d} made this week`,
    i.depositsTodayCents ? `${money(i.depositsTodayCents)} in deposits collected for pros today` : "No deposits collected for pros today",
    `${plural(i.liveShops, "shop")} set up`,
  ];
  if (i.shopsWithoutPayments) todos.push(`Help ${plural(i.shopsWithoutPayments, "shop")} turn on card payments`);
  const headline = i.bookingsToday ? `${plural(i.bookingsToday, "appointment")} running across SideKick today.` : i.liveShops ? "Quiet day on the calendars." : "No shops set up yet.";
  return { id: "ops", name: "Bolt", role: "Ops", mood: todos.length ? "busy" : "good", headline, lines, action: { label: "See ops", href: "?tab=ops" }, todos };
}

export function buildAgents(i: AgentInput): Agent[] {
  return [sales(i), support(i), finance(i), marketing(i), ops(i)];
}

/** "Good morning" etc. for the owner's local hour. */
export function greeting(hour: number) {
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Profit over 30 days: money in, minus Stripe fees, minus a month of costs. */
export function profit30(revenue: Revenue | null, spendCents: number) {
  if (!revenue) return null;
  return revenue.d30Cents - revenue.feesD30Cents - spendCents;
}
