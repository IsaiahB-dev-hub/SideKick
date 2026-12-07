// Earnings statements: the numbers behind the downloadable PDF.
// Pure functions only (no database, no PDF) so they can be tested.
import { shopCut } from "./money";
import { addDays, isDay } from "./time";

export type StatementRow = {
  staff_id: string;
  starts_at: string;
  status: string;
  price_cents: number;
  tip_cents: number;
  deposit_cents: number;
  fee_cents: number;
  deposit_status: string | null;
};

export type PeriodKind = "month" | "quarter" | "year" | "custom";

/** A stretch of days in the shop's timezone. `to` is inclusive. */
export type Period = { kind: PeriodKind; from: string; to: string; label: string };

/** Longest custom range we'll build a statement for. */
export const MAX_RANGE_DAYS = 366 * 3;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function lastDayOfMonth(y: number, m: number) {
  // m is 1-12; day 0 of the next month is the last day of this one.
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const pad = (n: number) => String(n).padStart(2, "0");

export function fmtLongDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`;
}

export function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/**
 * Reads the period from the page's query string. Falls back to this year so far.
 * Never reaches past `today`: a statement only covers days that have happened.
 */
export function parsePeriod(q: { p?: string; m?: string; q?: string; y?: string; from?: string; to?: string }, today: string): Period {
  const thisYear = Number(today.slice(0, 4));
  const clampTo = (to: string) => (to > today ? today : to);
  const kind = (["month", "quarter", "year", "custom"] as const).find((k) => k === q.p) ?? "year";

  if (kind === "month") {
    const ok = /^\d{4}-(0[1-9]|1[0-2])$/.test(q.m ?? "");
    const ym = ok && q.m! <= today.slice(0, 7) ? q.m! : today.slice(0, 7);
    const [y, m] = ym.split("-").map(Number);
    return { kind, from: `${ym}-01`, to: clampTo(`${ym}-${pad(lastDayOfMonth(y, m))}`), label: monthLabel(ym) };
  }
  if (kind === "quarter") {
    const mm = /^(\d{4})-Q([1-4])$/.exec(q.q ?? "");
    const curQ = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1;
    let y = mm ? Number(mm[1]) : thisYear;
    let n = mm ? Number(mm[2]) : curQ;
    if (y > thisYear || (y === thisYear && n > curQ)) [y, n] = [thisYear, curQ];
    const m1 = (n - 1) * 3 + 1;
    return { kind, from: `${y}-${pad(m1)}-01`, to: clampTo(`${y}-${pad(m1 + 2)}-${pad(lastDayOfMonth(y, m1 + 2))}`), label: `Q${n} ${y}` };
  }
  if (kind === "custom" && isDay(q.from) && isDay(q.to)) {
    let from = q.from!;
    let to = clampTo(q.to!);
    if (from > to) [from, to] = [to, from];
    if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) from = addDays(to, -(MAX_RANGE_DAYS - 1));
    return { kind, from, to, label: `${fmtLongDay(from)} – ${fmtLongDay(to)}` };
  }
  const y = /^\d{4}$/.test(q.y ?? "") && Number(q.y) <= thisYear && Number(q.y) >= 2000 ? Number(q.y) : thisYear;
  const to = clampTo(`${y}-12-31`);
  return { kind: "year", from: `${y}-01-01`, to, label: y === thisYear ? `${y} (Jan 1 – ${fmtLongDay(to).replace(/, \d{4}$/, "")})` : String(y) };
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400e3);
}

/** Every month (YYYY-MM) the period touches, oldest first. */
export function monthsIn(p: Pick<Period, "from" | "to">) {
  const out: string[] = [];
  let y = Number(p.from.slice(0, 4));
  let m = Number(p.from.slice(5, 7));
  const end = p.to.slice(0, 7);
  for (;;) {
    const ym = `${y}-${pad(m)}`;
    if (ym > end) break;
    out.push(ym);
    m += 1;
    if (m > 12) [y, m] = [y + 1, 1];
  }
  return out;
}

export type Totals = {
  /** Appointments marked done. */
  done: number;
  noShows: number;
  cancelled: number;
  /** Service prices of done appointments. */
  services: number;
  tips: number;
  /** Deposits paid by card through Stripe that went toward done appointments. */
  depositsApplied: number;
  /** Rest of done appointments (price + tip − deposit), recorded by the pro as paid at the shop. */
  paidInPerson: number;
  /** Deposits kept and card fees charged for no-shows and late cancels, through Stripe. */
  protection: number;
  /** Everything above: services + tips + protection. */
  gross: number;
};

const ZERO: Totals = { done: 0, noShows: 0, cancelled: 0, services: 0, tips: 0, depositsApplied: 0, paidInPerson: 0, protection: 0, gross: 0 };

/** Adds one appointment to running totals. fee_cents already includes a kept deposit (see payments.ts keepDeposit/chargeNoShow). */
function add(t: Totals, a: StatementRow): Totals {
  if (a.status === "done") {
    const dep = a.deposit_status === "paid" ? Math.min(a.deposit_cents, a.price_cents + a.tip_cents) : 0;
    const svc = a.price_cents;
    const tip = a.tip_cents;
    return {
      ...t,
      done: t.done + 1,
      services: t.services + svc,
      tips: t.tips + tip,
      depositsApplied: t.depositsApplied + dep,
      paidInPerson: t.paidInPerson + Math.max(0, svc + tip - dep),
      gross: t.gross + svc + tip,
    };
  }
  if (a.status === "no_show" || a.status === "cancelled") {
    const fee = Math.max(0, a.fee_cents);
    return {
      ...t,
      noShows: t.noShows + (a.status === "no_show" ? 1 : 0),
      cancelled: t.cancelled + (a.status === "cancelled" ? 1 : 0),
      protection: t.protection + fee,
      gross: t.gross + fee,
    };
  }
  return t;
}

export function totalsOf(rows: StatementRow[]): Totals {
  return rows.reduce(add, ZERO);
}

/** Taken through Stripe on the pro's own account: deposits used + no-show protection. */
export function throughStripe(t: Totals) {
  return t.depositsApplied + t.protection;
}

/** Groups rows by the month they happened in, in the shop's timezone. */
export function byMonth(rows: StatementRow[], p: Pick<Period, "from" | "to">, dayOf: (iso: string) => string) {
  const map = new Map(monthsIn(p).map((ym) => [ym, ZERO]));
  for (const a of rows) {
    const ym = dayOf(a.starts_at).slice(0, 7);
    if (map.has(ym)) map.set(ym, add(map.get(ym)!, a));
  }
  return [...map].map(([ym, t]) => ({ ym, label: monthLabel(ym), t }));
}

export type ChairPerson = {
  id: string;
  name: string;
  role: string;
  active: boolean;
  pay_model: string;
  rent_cents: number;
  rent_period: string;
  commission_pct: number;
};

export type ChairLine = {
  person: ChairPerson;
  t: Totals;
  /** Estimated rent or commission owed to the shop, from Team settings. */
  shopCut: number;
  /** What's left for the pro after the shop's cut (never below zero). */
  payout: number;
  how: string;
};

/** Per-chair payout report for a Shop plan: what each person took in and the shop's estimated cut. */
export function chairReport(rows: StatementRow[], team: ChairPerson[], p: Pick<Period, "from" | "to">) {
  const days = daysBetween(p.from, p.to) + 1;
  const lines: ChairLine[] = team
    .map((person) => {
      const t = totalsOf(rows.filter((a) => a.staff_id === person.id));
      const cut = person.role === "owner" ? 0 : shopCut(person, t.services, days);
      const how =
        person.role === "owner"
          ? "Owner"
          : person.pay_model === "commission"
            ? `${person.commission_pct}% commission on services`
            : person.pay_model === "rent"
              ? `Rent ${(person.rent_cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: person.rent_cents % 100 ? 2 : 0 })}/${person.rent_period === "week" ? "wk" : "mo"}, pro-rated`
              : "No split set";
      return { person, t, shopCut: cut, payout: Math.max(0, t.gross - cut), how };
    })
    .filter((l) => l.person.active || l.t.gross > 0 || l.t.done > 0);
  const sum = lines.reduce((s, l) => ({ gross: s.gross + l.t.gross, cut: s.cut + l.shopCut, payout: s.payout + l.payout }), { gross: 0, cut: 0, payout: 0 });
  return { lines, sum, days };
}

/** File name like "sidekick-earnings-2026-01-01-to-2026-03-31.pdf". */
export function statementFileName(kind: "statement" | "payouts", p: Pick<Period, "from" | "to">) {
  return `sidekick-${kind === "payouts" ? "chair-payouts" : "earnings"}-${p.from}-to-${p.to}.pdf`;
}

/** The disclaimer printed on every page. Plain words so a landlord or lender can't mistake what it is. */
export const STATEMENT_DISCLAIMER = [
  "Self-reported summary. This statement was created by the account holder from appointments recorded in SideKick.",
  "SideKick Booking LLC does not verify, audit or guarantee these amounts, and this is not proof of income, a tax form (such as a 1099-K), a bank statement or a pay stub.",
  "Amounts paid at the shop are what the pro marked as done; SideKick did not process them. Card amounts were processed by Stripe on the pro's own Stripe account, before Stripe fees; Stripe's records are the source for those.",
  "Figures don't include refunds or adjustments made outside SideKick. Not tax, legal or financial advice.",
];

export const PAYOUT_DISCLAIMER =
  "Shop cuts are estimates from the rent and commission set in Team, spread over the days in this period. They are not payroll, a pay stub or a 1099-NEC. Confirm amounts with each team member.";
