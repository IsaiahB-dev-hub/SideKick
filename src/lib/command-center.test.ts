import { describe, expect, it } from "vitest";
import { buildAgents, changeLabel, greeting, parseRange, summarizeRange, profit30, summarizeRevenue, totalSpend, type AgentInput } from "./command-center";

const DAY = 86400e3;
const now = Date.parse("2026-12-06T19:00:00Z"); // noon in Phoenix
const dayOf = (t: number) => new Date(t - 7 * 3600e3).toISOString().slice(0, 10); // Phoenix is always UTC-7

describe("summarizeRevenue", () => {
  it("adds payments, takes off refunds, counts fees and uses the owner's day", () => {
    const r = summarizeRevenue(
      [
        { created: now - 3600e3, type: "charge", amountCents: 2400, feeCents: 100 },
        { created: Date.parse("2026-12-06T05:00:00Z"), type: "payment", amountCents: 4400, feeCents: 158 }, // Dec 5 in Phoenix
        { created: now - 3 * DAY, type: "refund", amountCents: -2400, feeCents: 0 },
        { created: now - 20 * DAY, type: "charge", amountCents: 6900, feeCents: 230 },
        { created: now - 40 * DAY, type: "charge", amountCents: 9999, feeCents: 0 },
        { created: now - DAY, type: "payout", amountCents: -5000, feeCents: 0 },
      ],
      now,
      "2026-12-06",
      dayOf,
    );
    expect(r.todayCents).toBe(2400);
    expect(r.d7Cents).toBe(2400 + 4400 - 2400);
    expect(r.d30Cents).toBe(2400 + 4400 - 2400 + 6900);
    expect(r.feesD30Cents).toBe(100 + 158 + 230);
    expect(r.refundsD30Cents).toBe(2400);
    expect(r.daily).toHaveLength(14);
    expect(r.daily.at(-1)).toEqual({ day: "2026-12-06", cents: 2400 });
    expect(r.daily.at(-2)).toEqual({ day: "2026-12-05", cents: 4400 });
  });
});

describe("spend and profit", () => {
  it("totals costs and subtracts fees and spend", () => {
    expect(totalSpend([{ id: "a", name: "Vercel", monthly_cents: 2000, note: "", sort: 1 }, { id: "b", name: "Domain", monthly_cents: 100, note: "", sort: 2 }])).toBe(2100);
    expect(profit30({ todayCents: 0, d7Cents: 0, d30Cents: 10000, feesD30Cents: 500, refundsD30Cents: 0, daily: [] }, 2100)).toBe(7400);
    expect(profit30(null, 100)).toBeNull();
  });
});

const base: AgentInput = {
  now,
  plansOpenAt: Date.parse("2026-12-14T00:00:00-07:00"),
  testMode: true,
  revenue: { todayCents: 0, d7Cents: 0, d30Cents: 0, feesD30Cents: 0, refundsD30Cents: 0, daily: [] },
  mrrCents: 0,
  paying: 0,
  newPaid7d: 0,
  cancelled30d: 0,
  cancelling: 0,
  pastDue: 0,
  signupsToday: 2,
  signups7d: 5,
  signupsPrev7d: 1,
  totalSignups: 6,
  finishedSetup: 4,
  stuckInSetup: 0,
  foundersReady: true,
  foundersTaken: 3,
  foundingSpots: 25,
  earlyList: 0,
  codesToSend: 3,
  foundersPastDeadline: 0,
  supportReady: true,
  openSupport: 0,
  oldestOpenHours: 0,
  costsReady: true,
  spendCents: 3000,
  costsAtZero: 0,
  bookingsToday: 4,
  bookings7d: 10,
  depositsTodayCents: 2000,
  shopsWithoutPayments: 0,
  liveShops: 4,
};

describe("buildAgents", () => {
  it("gives five agents in a fixed order", () => {
    expect(buildAgents(base).map((a) => a.role)).toEqual(["Sales", "Support", "Finance", "Marketing", "Ops"]);
  });

  it("Support asks for you when pros are waiting", () => {
    const quiet = buildAgents(base)[1];
    expect(quiet.mood).toBe("good");
    expect(quiet.todos).toEqual([]);
    const busy = buildAgents({ ...base, openSupport: 2, oldestOpenHours: 30 })[1];
    expect(busy.mood).toBe("needs");
    expect(busy.headline).toBe("2 pros waiting on a reply.");
    expect(busy.lines[0]).toBe("Oldest has waited 1 day");
    expect(busy.todos).toEqual(["Answer 2 support messages"]);
  });

  it("Marketing only asks to send founder codes once plans are open", () => {
    const before = buildAgents(base)[3];
    expect(before.todos.some((t) => t.includes("code"))).toBe(false);
    expect(before.headline).toContain("22 founding spots left");
    const after = buildAgents({ ...base, now: base.plansOpenAt + 1000 })[3];
    expect(after.todos).toContain("Send 3 founders their code");
  });

  it("Finance flags $0 costs, failed payments and missing Stripe", () => {
    const f = buildAgents({ ...base, costsAtZero: 2, pastDue: 1 })[2];
    expect(f.todos).toEqual(["Fill in 2 monthly costs still at $0", "1 member with a failed payment"]);
    expect(f.lines[0]).toContain("test mode");
    expect(buildAgents({ ...base, revenue: null })[2].mood).toBe("needs");
    expect(buildAgents({ ...base, costsReady: false })[2].todos[0]).toContain("update-13");
  });

  it("Sales asks for follow-ups when nobody paid this week after launch", () => {
    const s = buildAgents({ ...base, now: base.plansOpenAt + DAY })[0];
    expect(s.mood).toBe("needs");
    expect(buildAgents({ ...base, stuckInSetup: 2 })[0].todos[0]).toBe("Nudge 2 pros who started setup and stopped");
  });

  it("Ops reports today's calendar", () => {
    expect(buildAgents(base)[4].headline).toBe("4 appointments running across SideKick today.");
    expect(buildAgents({ ...base, shopsWithoutPayments: 1 })[4].todos).toEqual(["Help 1 shop turn on card payments"]);
  });
});

it("greets by time of day", () => {
  expect(greeting(8)).toBe("Good morning");
  expect(greeting(13)).toBe("Good afternoon");
  expect(greeting(20)).toBe("Good evening");
});


describe("summarizeRange", () => {
  const moves = [
    { created: now - 3600e3, type: "charge", amountCents: 2400, feeCents: 100 },
    { created: now - 10 * DAY, type: "charge", amountCents: 4400, feeCents: 158 },
    { created: now - 9 * DAY, type: "refund", amountCents: -1000, feeCents: 0 },
    { created: now - 40 * DAY, type: "charge", amountCents: 6900, feeCents: 230 },
  ];
  it("adds the range and the period before", () => {
    const r7 = summarizeRange(moves, now, 7, dayOf);
    expect(r7.totalCents).toBe(2400);
    expect(r7.prevTotalCents).toBe(4400 - 1000);
    expect(r7.bars).toHaveLength(7);
    expect(r7.bars.at(-1)).toEqual({ label: "6", cents: 2400 });
    const r30 = summarizeRange(moves, now, 30, dayOf);
    expect(r30.totalCents).toBe(5800);
    expect(r30.refundsCents).toBe(1000);
    expect(r30.prevTotalCents).toBe(6900);
    const r90 = summarizeRange(moves, now, 90, dayOf);
    expect(r90.bars).toHaveLength(13);
    expect(r90.bars.reduce((t, b) => t + b.cents, 0)).toBe(12700);
  });
  it("reads the range and compares periods", () => {
    expect(parseRange("7")).toBe(7);
    expect(parseRange("90")).toBe(90);
    expect(parseRange("abc")).toBe(30);
    expect(changeLabel(150, 100)).toBe("+50%");
    expect(changeLabel(50, 100)).toBe("−50%");
    expect(changeLabel(5, 0)).toBe("new");
  });
});
