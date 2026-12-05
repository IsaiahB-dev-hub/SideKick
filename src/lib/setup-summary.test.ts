import { describe, expect, it } from "vitest";
import { depositSummary, hoursSummary, servicesSummary } from "./setup-summary";

const h = (weekday: number, open_min = 540, close_min = 1080) => ({ weekday, open_min, close_min });

describe("setup summaries", () => {
  it("services", () => {
    expect(servicesSummary([])).toMatch(/No services/);
    expect(servicesSummary([{ price_cents: 3000 }])).toBe("1 service · $30");
    expect(servicesSummary([{ price_cents: 2500 }, { price_cents: 6000 }, { price_cents: 4000 }])).toBe("3 services · $25 to $60");
  });
  it("hours groups back-to-back days", () => {
    expect(hoursSummary([h(2), h(3), h(4), h(5), h(6)])).toBe("Tue to Sat 9 AM to 6 PM");
    expect(hoursSummary([h(1), h(2), h(6, 600, 960)])).toBe("Mon to Tue 9 AM to 6 PM · Sat 10 AM to 4 PM");
    expect(hoursSummary([h(6), h(0)])).toBe("Sat to Sun 9 AM to 6 PM");
    expect(hoursSummary([])).toMatch(/Closed every day/);
  });
  it("deposits", () => {
    expect(depositSummary({ deposit_type: "flat", deposit_value: 1000, no_show_pct: 50 })).toBe("$10 deposit · 50% no-show fee");
    expect(depositSummary({ deposit_type: "pct", deposit_value: 20, no_show_pct: 0 })).toBe("20% deposit · No no-show fee");
  });
});
