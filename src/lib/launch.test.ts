import { describe, expect, it } from "vitest";
import { DEFAULT_PLANS_OPEN_AT, plansOpen, plansOpenAt, plansOpenLabel } from "./launch";

const dec14 = Date.parse(DEFAULT_PLANS_OPEN_AT);

describe("plans launch", () => {
  it("defaults to Dec 14 midnight Arizona time", () => {
    expect(plansOpenAt(undefined)).toBe(dec14);
    expect(plansOpenAt("")).toBe(dec14);
    expect(plansOpenAt("garbage")).toBe(dec14);
    expect(new Date(dec14).toISOString()).toBe("2026-12-14T07:00:00.000Z");
  });
  it("opens right away with now", () => {
    expect(plansOpen(Date.parse("2026-12-06T12:00:00Z"), plansOpenAt("now"))).toBe(true);
    expect(plansOpenAt("OPEN")).toBe(0);
  });
  it("reads a date or date and time as Arizona time", () => {
    expect(new Date(plansOpenAt("2026-12-20")).toISOString()).toBe("2026-12-20T07:00:00.000Z");
    expect(new Date(plansOpenAt("2026-12-14T09:00")).toISOString()).toBe("2026-12-14T16:00:00.000Z");
    expect(new Date(plansOpenAt("2026-12-14T09:00:00Z")).toISOString()).toBe("2026-12-14T09:00:00.000Z");
  });
  it("is closed before and open at the moment", () => {
    expect(plansOpen(dec14 - 1, dec14)).toBe(false);
    expect(plansOpen(dec14, dec14)).toBe(true);
  });
  it("labels the day in Arizona time", () => {
    expect(plansOpenLabel(dec14)).toBe("Dec 14");
  });
});
