import { describe, expect, it } from "vitest";
import { bookableTeamSize, canTakeBookings, freeHandles } from "./access";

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

describe("bookableTeamSize", () => {
  const biz = (plan: string, status: string, chairs = 1, handle = "fades") => ({ plan: plan as "shop", subscription_status: status, chairs, handle });
  const on = { stripeOn: true, free: [] as string[] };
  it("only the owner is bookable off the Shop plan", () => {
    expect(bookableTeamSize(biz("solo", "active"), on)).toBe(1);
    expect(bookableTeamSize(biz("pro", "active"), on)).toBe(1);
    expect(bookableTeamSize(biz("elite", "active"), on)).toBe(1);
    expect(bookableTeamSize(biz("shop", "canceled", 5), on)).toBe(1);
  });
  it("a Shop plan books as many people as chairs paid for, at least 2", () => {
    expect(bookableTeamSize(biz("shop", "active", 1), on)).toBe(2);
    expect(bookableTeamSize(biz("shop", "past_due", 4), on)).toBe(4);
  });
  it("free handles and setups without Stripe aren't limited", () => {
    expect(bookableTeamSize(biz("solo", "none"), { stripeOn: true, free: ["fades"] })).toBe(Infinity);
    expect(bookableTeamSize(biz("solo", "none"), { stripeOn: false, free: [] })).toBe(Infinity);
  });
});
