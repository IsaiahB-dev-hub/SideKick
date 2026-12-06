/**
 * Founding members. Change FOUNDING_SPOTS to open more (or fewer) spots,
 * and set FOUNDER_OFFER_OPEN to false to hide the in-app banner for everyone.
 */
export const FOUNDING_SPOTS = 25;
export const FOUNDER_OFFER_OPEN = true;
/** When founders hear their price, shown in the banner. */
export const FOUNDER_PRICE_BY = "Dec 14";
/** Cookie that remembers a pro closed the banner (one per browser). */
export const FOUNDER_DISMISS_COOKIE = "sk-founder-hide";

export type FounderKind = "founder" | "waitlist";
export type FounderStatus = { kind: FounderKind | null; spot: number | null; spotsLeft: number };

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
