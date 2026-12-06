/**
 * Founding members. Change FOUNDING_SPOTS to open more (or fewer) spots,
 * and set FOUNDER_OFFER_OPEN to false to hide the in-app banner for everyone.
 */
export const FOUNDING_SPOTS = 25;
export const FOUNDER_OFFER_OPEN = true;
/**
 * The founding discount, as a percent off the regular plan price, for as long as they stay subscribed.
 * Change it here only: the banner, the owner dashboard and the Terms page all read it.
 * It must match the percent on the Stripe coupon behind the founding code.
 */
export const FOUNDER_DISCOUNT_PCT = 20;
/** Plans the founding discount works on (SideKick Elite is left out). */
export const FOUNDER_PLAN_NAMES = ["Solo", "Pro", "Shop"];
/**
 * Founders must start a paid plan by the end of this day (Arizona time), or their spot can go to the next pro on the early list.
 * Change the date here only.
 */
export const FOUNDER_DEADLINE = "2026-12-21T23:59:59-07:00";
/** Anyone given a spot late (or moved up from the early list) always gets at least this many days to start a plan. */
export const FOUNDER_GRACE_DAYS = 7;
/** Cookie that remembers a pro closed the banner (one per browser). */
export const FOUNDER_DISMISS_COOKIE = "sk-founder-hide";

export type FounderKind = "founder" | "waitlist" | "released";
export type FounderStatus = {
  kind: FounderKind | null;
  spot: number | null;
  spotsLeft: number;
  /** When this founder must start a plan by (ms). For someone who hasn't claimed yet: the date they'd get if they claimed now. */
  deadline: number;
  /** A founder who still hasn't started a plan after their deadline. */
  pastDeadline: boolean;
  codeSent: boolean;
};

/** Where a founder stands, for the owner dashboard. */
export type FounderStage = "claimed" | "code_sent" | "subscribed" | "expired" | "released" | "waitlist";

export const STAGE_LABEL: Record<FounderStage, string> = {
  claimed: "Claimed",
  code_sent: "Code sent",
  subscribed: "Subscribed",
  expired: "Past deadline, unpaid",
  released: "Spot released",
  waitlist: "Early list",
};

/** "20% off Solo, Pro or Shop" */
export function founderOfferShort(pct = FOUNDER_DISCOUNT_PCT) {
  const names = FOUNDER_PLAN_NAMES;
  return `${pct}% off ${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

/**
 * The date a founder must start a plan by: the founder deadline, or a week after they got the spot if that's later
 * (so someone moved up from the early list on Dec 20 isn't left with one day).
 */
export function founderDeadline(claimedAt: string | number, deadline = FOUNDER_DEADLINE, graceDays = FOUNDER_GRACE_DAYS) {
  const claimed = typeof claimedAt === "number" ? claimedAt : Date.parse(claimedAt);
  const fixed = Date.parse(deadline);
  return Math.max(fixed, claimed + graceDays * 86400e3);
}

/** "Dec 21" in Arizona time. */
export function dayLabel(t: number) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" }).format(t);
}

/** Where a founding-spot row stands. "Subscribed" comes from the shop's plan, never from a checkbox. */
export function founderStage(
  row: { kind: FounderKind; claimed_at: string; code_sent_at?: string | null },
  subscribed: boolean,
  now = Date.now(),
): FounderStage {
  if (row.kind === "waitlist") return "waitlist";
  if (row.kind === "released") return "released";
  if (subscribed) return "subscribed";
  if (now > founderDeadline(row.claimed_at)) return "expired";
  return row.code_sent_at ? "code_sent" : "claimed";
}

/** Spots left, never below zero. */
export function spotsLeft(claimed: number, cap = FOUNDING_SPOTS) {
  return Math.max(0, cap - claimed);
}

/** "#3" for the third founder to claim, from the claim times of every founder. */
export function spotNumber(myClaim: string, founderClaims: string[]) {
  const mine = Date.parse(myClaim);
  return founderClaims.filter((c) => Date.parse(c) <= mine).length;
}

/** One CSV field, quoted when it needs to be. A leading = + - @ is escaped so spreadsheets don't run it as a formula (phone numbers are left alone). */
export function csvField(v: string) {
  let s = v ?? "";
  if (/^[=+\-@\t\r]/.test(s) && !/^[+\d\s().-]+$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: string[][]) {
  return rows.map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";
}
