import { describe, expect, it } from "vitest";
import { cleanPromoCode } from "./promo";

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
