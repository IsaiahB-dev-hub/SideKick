import { describe, expect, it } from "vitest";
import { byMonth, chairReport, monthsIn, parsePeriod, statementFileName, throughStripe, totalsOf, type StatementRow } from "./statement";
import { statementPdf, payoutPdf } from "./statement-pdf";

const r = (o: Partial<StatementRow>): StatementRow => ({
  staff_id: "s1", starts_at: "2026-03-10T18:00:00Z", status: "done", price_cents: 4000, tip_cents: 0, deposit_cents: 0, fee_cents: 0, deposit_status: "none", ...o,
});

describe("parsePeriod", () => {
  const today = "2026-12-07";
  it("defaults to this year so far", () => {
    expect(parsePeriod({}, today)).toMatchObject({ kind: "year", from: "2026-01-01", to: "2026-12-07" });
  });
  it("past year is whole", () => {
    expect(parsePeriod({ p: "year", y: "2025" }, today)).toMatchObject({ from: "2025-01-01", to: "2025-12-31", label: "2025" });
  });
  it("month handles length and clamps to today", () => {
    expect(parsePeriod({ p: "month", m: "2026-02" }, today)).toMatchObject({ from: "2026-02-01", to: "2026-02-28", label: "February 2026" });
    expect(parsePeriod({ p: "month", m: "2026-12" }, today).to).toBe("2026-12-07");
    expect(parsePeriod({ p: "month", m: "2027-01" }, today).from).toBe("2026-12-01");
  });
  it("quarter", () => {
    expect(parsePeriod({ p: "quarter", q: "2026-Q2" }, today)).toMatchObject({ from: "2026-04-01", to: "2026-06-30", label: "Q2 2026" });
    expect(parsePeriod({ p: "quarter", q: "2027-Q1" }, today)).toMatchObject({ from: "2026-10-01", to: "2026-12-07" });
  });
  it("custom swaps, clamps and caps", () => {
    expect(parsePeriod({ p: "custom", from: "2026-05-01", to: "2026-03-01" }, today)).toMatchObject({ from: "2026-03-01", to: "2026-05-01" });
    expect(parsePeriod({ p: "custom", from: "2026-11-01", to: "2027-05-01" }, today).to).toBe(today);
    expect(parsePeriod({ p: "custom", from: "2010-01-01", to: "2026-12-01" }, today).from > "2023-01-01").toBe(true);
    expect(parsePeriod({ p: "custom", from: "junk", to: "2026-01-01" }, today).kind).toBe("year");
  });
});

describe("totals", () => {
  it("splits card deposits from money paid at the shop and doesn't double count kept deposits", () => {
    const t = totalsOf([
      r({ price_cents: 5000, tip_cents: 1000, deposit_cents: 1000, deposit_status: "paid" }),
      r({ price_cents: 3000 }),
      r({ status: "no_show", deposit_cents: 1000, deposit_status: "kept", fee_cents: 2500 }),
      r({ status: "cancelled", deposit_cents: 1000, deposit_status: "refunded", fee_cents: 0 }),
      r({ status: "booked", price_cents: 9999 }),
    ]);
    expect(t).toMatchObject({ done: 2, noShows: 1, cancelled: 1, services: 8000, tips: 1000, depositsApplied: 1000, paidInPerson: 8000, protection: 2500, gross: 11500 });
    expect(throughStripe(t)).toBe(3500);
    expect(t.depositsApplied + t.paidInPerson + t.protection).toBe(t.gross);
  });
});

describe("months", () => {
  it("lists every month across years", () => {
    expect(monthsIn({ from: "2025-11-15", to: "2026-02-01" })).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
  it("buckets by the shop's day", () => {
    const rows = [r({ starts_at: "2026-03-01T05:00:00Z" }), r({ starts_at: "2026-03-20T18:00:00Z" })];
    const m = byMonth(rows, { from: "2026-02-01", to: "2026-03-31" }, (iso) => (iso.startsWith("2026-03-01T05") ? "2026-02-28" : iso.slice(0, 10)));
    expect(m.map((x) => [x.ym, x.t.done])).toEqual([["2026-02", 1], ["2026-03", 1]]);
  });
});

describe("chair report", () => {
  const team = [
    { id: "o", name: "Owner", role: "owner", active: true, pay_model: "none", rent_cents: 0, rent_period: "month", commission_pct: 0 },
    { id: "a", name: "Ana", role: "barber", active: true, pay_model: "commission", rent_cents: 0, rent_period: "month", commission_pct: 40 },
    { id: "b", name: "Bo", role: "barber", active: true, pay_model: "rent", rent_cents: 20000, rent_period: "week", commission_pct: 0 },
    { id: "c", name: "Gone", role: "barber", active: false, pay_model: "none", rent_cents: 0, rent_period: "month", commission_pct: 0 },
  ];
  it("computes cuts and drops inactive people with nothing", () => {
    const rows = [r({ staff_id: "a", price_cents: 10000, tip_cents: 2000 }), r({ staff_id: "b", price_cents: 5000 }), r({ staff_id: "o", price_cents: 3000 })];
    const rep = chairReport(rows, team, { from: "2026-03-01", to: "2026-03-14" });
    expect(rep.lines.map((l) => l.person.id)).toEqual(["o", "a", "b"]);
    const a = rep.lines[1];
    expect(a.shopCut).toBe(4000); // 40% of services, not tips
    expect(a.payout).toBe(8000);
    expect(rep.lines[2].shopCut).toBe(40000); // two weeks of $200/wk rent
    expect(rep.lines[2].payout).toBe(0); // never below zero
    expect(rep.sum.gross).toBe(20000);
  });
});

describe("pdf", () => {
  const period = parsePeriod({ p: "year", y: "2025" }, "2026-12-07");
  it("builds a statement with many months and odd characters", async () => {
    const rows = [r({ starts_at: "2025-01-05T18:00:00Z" }), r({ starts_at: "2025-07-05T18:00:00Z", tip_cents: 500 })];
    const bytes = await statementPdf({
      businessName: "Café Fades ✂️ 💈", proName: "Dre Mitchell", scope: "", city: "Mesa, AZ", link: "sidekickbooking.com/dre", period, preparedOn: "Dec 7, 2026",
      totals: totalsOf(rows), months: byMonth(rows, period, (i) => i.slice(0, 10)),
    });
    const head = Buffer.from(bytes.slice(0, 5)).toString();
    expect(head).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(2000);
  });
  it("builds a payout report", async () => {
    const team = [{ id: "s1", name: "Ana", role: "barber", active: true, pay_model: "commission", rent_cents: 0, rent_period: "month", commission_pct: 30 }];
    const rep = chairReport([r({})], team, period);
    const bytes = await payoutPdf({ businessName: "Northside", proName: "Owner", city: "", link: "x", period, preparedOn: "Dec 7, 2026", lines: rep.lines, sum: rep.sum });
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
  });
  it("names files", () => {
    expect(statementFileName("payouts", period)).toBe("sidekick-chair-payouts-2025-01-01-to-2025-12-31.pdf");
  });
});
