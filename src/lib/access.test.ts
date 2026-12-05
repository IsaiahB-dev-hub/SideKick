import { describe, expect, it } from "vitest";
import { canTakeBookings, freeHandles } from "./access";

describe("canTakeBookings", () => {
  const shop = (status: string, handle = "fades") => ({ subscription_status: status, handle });
  it("locks booking until the shop is on a plan", () => {
    expect(canTakeBookings(shop("none"), { stripeOn: true, free: [] })).toBe(false);
    expect(canTakeBookings(shop("canceled"), { stripeOn: true, free: [] })).toBe(false);
    expect(canTakeBookings(shop("incomplete"), { stripeOn: true, free: [] })).toBe(false);
  });
  it("opens booking for paid plans, including a late payment", () => {
    for (const s of ["active", "trialing", "past_due"]) expect(canTakeBookings(shop(s), { stripeOn: true, free: [] })).toBe(true);
  });
  it("lets listed free handles book without a plan", () => {
    expect(canTakeBookings(shop("none", "Fades"), { stripeOn: true, free: freeHandles(" fades , demo") })).toBe(true);
  });
  it("never locks when Stripe isn't set up", () => {
    expect(canTakeBookings(shop("none"), { stripeOn: false, free: [] })).toBe(true);
  });
});
