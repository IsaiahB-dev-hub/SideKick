import { describe, expect, it } from "vitest";
import { cleanIntake, cleanSetupStatus, SETUP_SERVICE, setupIncluded } from "./setup-service";

describe("done-for-you setup", () => {
  it("is priced inside the $50-100 range Isaiah asked for", () => {
    expect(SETUP_SERVICE.price).toBeGreaterThanOrEqual(50);
    expect(SETUP_SERVICE.price).toBeLessThanOrEqual(100);
  });
  it("says ManyChat is a separate subscription", () => {
    expect(SETUP_SERVICE.manychatNote).toMatch(/separate subscription/);
  });
  it("is included with Elite only", () => {
    expect(setupIncluded("elite")).toBe(true);
    expect(setupIncluded("pro")).toBe(false);
  });
  it("never promises bookings", () => {
    const all = [SETUP_SERVICE.pitch, SETUP_SERVICE.why, ...SETUP_SERVICE.includes].join(" ");
    expect(all).not.toMatch(/guarantee/i);
  });
  it("keeps known intake fields, trims, and needs one answer", () => {
    const form: Record<string, string> = { services: "  Fade $40, 45 min  ", hours: "", hacker: "x" };
    const r = cleanIntake((id) => form[id]);
    expect(r).toEqual({ intake: { services: "Fade $40, 45 min" } });
    expect(cleanIntake(() => "  ")).toEqual({ error: expect.any(String) });
  });
  it("cleans statuses", () => {
    expect(cleanSetupStatus("done")).toBe("done");
    expect(cleanSetupStatus("drop table")).toBe("new");
  });
});
