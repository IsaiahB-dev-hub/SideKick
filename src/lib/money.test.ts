import { describe, expect, it } from "vitest";
import { shopCut } from "./money";
import { shopMonthly } from "./plans";

describe("shopCut", () => {
  it("takes commission on services only", () => {
    expect(shopCut({ pay_model: "commission", commission_pct: 40, rent_cents: 0, rent_period: "week" }, 100_00, 7)).toBe(40_00);
  });
  it("spreads weekly rent over the days", () => {
    expect(shopCut({ pay_model: "rent", rent_cents: 200_00, rent_period: "week", commission_pct: 0 }, 0, 7)).toBe(200_00);
    expect(shopCut({ pay_model: "rent", rent_cents: 210_00, rent_period: "week", commission_pct: 0 }, 0, 3)).toBe(90_00);
  });
  it("spreads monthly rent over a year of days", () => {
    expect(shopCut({ pay_model: "rent", rent_cents: 800_00, rent_period: "month", commission_pct: 0 }, 0, 365)).toBe(9600_00);
  });
  it("is zero when nothing is set", () => {
    expect(shopCut({ pay_model: "none", rent_cents: 500, rent_period: "week", commission_pct: 50 }, 100_00, 7)).toBe(0);
  });
});

describe("Shop plan price", () => {
  it("15 chairs is $264 a month", () => expect(shopMonthly(15)).toBe(264));
  it("2 chairs is the base $69", () => expect(shopMonthly(2)).toBe(69));
});
