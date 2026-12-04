import { describe, expect, it } from "vitest";
import { addDays, weekStart, zonedParts, zonedToUtc } from "./time";

describe("time zones", () => {
  it("converts local wall time to UTC", () => {
    expect(zonedToUtc("2026-12-04", 9 * 60, "America/Los_Angeles").toISOString()).toBe("2026-12-04T17:00:00.000Z");
    expect(zonedToUtc("2026-07-04", 9 * 60, "America/New_York").toISOString()).toBe("2026-07-04T13:00:00.000Z");
  });

  it("handles daylight saving days", () => {
    // US clocks spring forward on 2026-03-08 at 2am.
    expect(zonedToUtc("2026-03-08", 0, "America/Chicago").toISOString()).toBe("2026-03-08T06:00:00.000Z");
    expect(zonedToUtc("2026-03-08", 12 * 60, "America/Chicago").toISOString()).toBe("2026-03-08T17:00:00.000Z");
  });

  it("round trips", () => {
    const d = zonedToUtc("2026-11-01", 15 * 60 + 30, "America/Denver");
    expect(zonedParts(d, "America/Denver")).toMatchObject({ day: "2026-11-01", minutes: 930, weekday: 0 });
  });

  it("does day math", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekStart("2026-12-06")).toBe("2026-11-30");
  });
});
