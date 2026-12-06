import { describe, expect, it } from "vitest";
import { cleanPromoCode, promoAllowed } from "./promo";

describe("cleanPromoCode", () => {
  it("trims, upper-cases and drops stray characters", () => {
    expect(cleanPromoCode("  founder ")).toBe("FOUNDER");
    expect(cleanPromoCode("found er!")).toBe("FOUNDER");
    expect(cleanPromoCode("beta_2026-x")).toBe("BETA_2026-X");
  });
  it("treats blank as no code", () => {
    expect(cleanPromoCode(null)).toBe("");
    expect(cleanPromoCode("   ")).toBe("");
  });
});

describe("promoAllowed", () => {
  it("allows promo codes on Solo, Pro and Shop", () => {
    expect(promoAllowed("solo")).toBe(true);
    expect(promoAllowed("pro")).toBe(true);
    expect(promoAllowed("shop")).toBe(true);
  });
  it("refuses promo codes on Elite and unknown plans", () => {
    expect(promoAllowed("elite")).toBe(false);
    expect(promoAllowed("nope")).toBe(false);
  });
});
