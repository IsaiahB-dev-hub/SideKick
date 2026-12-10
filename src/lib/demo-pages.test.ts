import { describe, expect, it } from "vitest";
import { DEMO_PAGES, PHOTO_CREDITS, demoBusiness, demoDepositCents } from "./demo-pages";
import { RESERVED_HANDLES } from "./text";

describe("sample booking pages", () => {
  it("has one page per craft with unique slugs", () => {
    expect(DEMO_PAGES).toHaveLength(8);
    expect(new Set(DEMO_PAGES.map((d) => d.slug)).size).toBe(8);
    expect(RESERVED_HANDLES.has("demo")).toBe(true);
  });

  it("links every tagged photo to a real service and credits every photo", () => {
    for (const d of DEMO_PAGES) {
      const pb = demoBusiness(d);
      for (const p of pb.photos ?? []) if (p.service_id) expect(pb.services.some((s) => s.id === p.service_id)).toBe(true);
      expect(d.photos.every((p) => p.by && /^photo-[\w-]+$/.test(p.id))).toBe(true);
    }
    expect(PHOTO_CREDITS.length).toBeGreaterThan(30);
  });

  it("never shows a deposit on pay-at-the-shop or free services", () => {
    for (const d of DEMO_PAGES) {
      for (const s of demoBusiness(d).services) {
        const dep = demoDepositCents(d, s);
        if (s.pay_option === "shop" || !s.price_cents) expect(dep).toBe(0);
        expect(dep).toBeLessThanOrEqual(s.price_cents);
      }
    }
  });
});
