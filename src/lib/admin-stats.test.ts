import { describe, expect, it } from "vitest";
import { countSince, discountedMonthlyCents, isAdminEmail, monthlyCents, planMonthlyCents, summarizePlans, weeklyCounts, type PlanSub } from "./admin-stats";

const DAY = 86400e3;
const NOW = Date.UTC(2026, 11, 5, 20);

function sub(over: Partial<PlanSub>): PlanSub {
  return { businessId: "b1", plan: "solo", status: "active", monthlyCents: 2400, created: NOW - 40 * DAY, trialStart: null, trialEnd: null, endedAt: null, cancelling: false, ...over };
}

describe("isAdminEmail", () => {
  it("matches any listed email, ignoring case and spaces", () => {
    expect(isAdminEmail("Owner@Mail.com", "a@b.com, owner@mail.com")).toBe(true);
    expect(isAdminEmail("x@mail.com", "a@b.com,owner@mail.com")).toBe(false);
  });
  it("lets nobody in when the list is empty or missing", () => {
    expect(isAdminEmail("a@b.com", undefined)).toBe(false);
    expect(isAdminEmail("a@b.com", "")).toBe(false);
    expect(isAdminEmail("", ",,")).toBe(false);
  });
  it("forgives quotes, brackets, mailto and new lines from pasting", () => {
    expect(isAdminEmail("owner@mail.com", '"owner@mail.com"')).toBe(true);
    expect(isAdminEmail("owner@mail.com", "'a@b.com'\n<Owner@Mail.com>")).toBe(true);
    expect(isAdminEmail("owner@mail.com", "mailto:owner@mail.com;")).toBe(true);
    expect(isAdminEmail("owner@mail.com", "owner")).toBe(false);
  });
});

describe("monthlyCents", () => {
  it("counts yearly prices as a twelfth and multiplies by quantity", () => {
    expect(monthlyCents([{ unitAmount: 6900, quantity: 1, interval: "month" }, { unitAmount: 1500, quantity: 13, interval: "month" }])).toBe(26400);
    expect(monthlyCents([{ unitAmount: 99900, quantity: 1, interval: "year" }])).toBe(8325);
  });
});

describe("planMonthlyCents", () => {
  it("uses plans.ts prices", () => {
    expect(planMonthlyCents("shop", "monthly", 15)).toBe(26400);
    expect(planMonthlyCents("pro", "yearly", 1)).toBe(Math.round(44000 / 12));
    expect(planMonthlyCents("elite", "monthly", 1)).toBe(8325);
  });
});

describe("summarizePlans", () => {
  it("adds up paying members and MRR by plan, judging each shop by its newest plan", () => {
    const s = summarizePlans(
      [
        sub({ businessId: "a", status: "canceled", endedAt: NOW - 10 * DAY, created: NOW - 90 * DAY }),
        sub({ businessId: "a", plan: "pro", monthlyCents: 4400, created: NOW - 9 * DAY }),
        sub({ businessId: "b", plan: "shop", monthlyCents: 26400, created: NOW - 2 * DAY }),
        sub({ businessId: "c", status: "past_due", cancelling: true }),
        sub({ businessId: "d", status: "incomplete", created: NOW - DAY }),
      ],
      NOW,
    );
    expect(s.payingCount).toBe(3);
    expect(s.mrrCents).toBe(4400 + 26400 + 2400);
    expect(s.byPlan.find((p) => p.id === "shop")).toMatchObject({ count: 1, mrrCents: 26400 });
    expect(s.newPaid7d).toBe(1);
    expect(s.newPaid30d).toBe(2);
    expect(s.cancelled30d).toBe(1);
    expect(s.cancelling).toBe(1);
    expect(s.pastDue).toBe(1);
  });
  it("works out trial to paid", () => {
    const s = summarizePlans(
      [
        sub({ businessId: "a", trialStart: NOW - 30 * DAY, trialEnd: NOW - 16 * DAY }),
        sub({ businessId: "b", status: "canceled", trialStart: NOW - 30 * DAY, trialEnd: NOW - 16 * DAY, endedAt: NOW - 16 * DAY }),
        sub({ businessId: "c", status: "trialing", trialStart: NOW - 2 * DAY, trialEnd: NOW + 12 * DAY }),
      ],
      NOW,
    );
    expect(s.trialsOver).toBe(2);
    expect(s.trialsConverted).toBe(1);
    expect(s.trialing).toBe(1);
  });
});

describe("weeklyCounts and countSince", () => {
  it("puts each time in its week, newest week last", () => {
    const w = weeklyCounts([NOW - DAY, NOW - 2 * DAY, NOW - 8 * DAY, NOW - 100 * DAY], NOW, 8);
    expect(w.map((x) => x.count)).toEqual([0, 0, 0, 0, 0, 0, 1, 2]);
    expect(countSince([NOW - DAY, NOW - 8 * DAY], NOW, 7)).toBe(1);
  });
});

describe("discountedMonthlyCents", () => {
  it("takes off ongoing promo codes and ignores one-time or expired ones", () => {
    expect(discountedMonthlyCents(4400, [{ percentOff: 20, amountOffCents: null, duration: "forever", end: null }], 1, NOW)).toBe(3520);
    expect(discountedMonthlyCents(4400, [{ percentOff: 50, amountOffCents: null, duration: "once", end: null }], 1, NOW)).toBe(4400);
    expect(discountedMonthlyCents(4400, [{ percentOff: 50, amountOffCents: null, duration: "repeating", end: NOW - DAY }], 1, NOW)).toBe(4400);
    expect(discountedMonthlyCents(3667, [{ percentOff: null, amountOffCents: 1200, duration: "forever", end: null }], 12, NOW)).toBe(3567);
  });
});
