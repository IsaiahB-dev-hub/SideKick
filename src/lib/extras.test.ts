import { describe, expect, it } from "vitest";
import { addTrail, addonsFor, canReview, parseIds, pickAddons, pickProducts, reviewAuthor, reviewStats, savedList, stars, withAddons, type Addon, type Product } from "./extras";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const C = "33333333-3333-4333-8333-333333333333";
const SVC = "44444444-4444-4444-8444-444444444444";
const OTHER = "55555555-5555-4555-8555-555555555555";

const addon = (id: string, over: Partial<Addon> = {}): Addon => ({
  id, business_id: "b", staff_id: "s", name: `Add ${id[0]}`, price_cents: 1000, extra_min: 10, service_ids: [], active: true, sort: 0, ...over,
});

describe("parseIds", () => {
  it("reads comma lists and repeated values, drops junk and repeats", () => {
    expect(parseIds(`${A},${B}`)).toEqual([A, B]);
    expect(parseIds([A, `${B},${A}`, "nope"])).toEqual([A, B]);
    expect(parseIds(undefined)).toEqual([]);
    expect(parseIds("<script>")).toEqual([]);
  });
});

describe("add-ons", () => {
  const list = [addon(A), addon(B, { service_ids: [OTHER] }), addon(C, { active: false })];
  it("offers only active add-ons for the picked service", () => {
    expect(addonsFor(list, SVC).map((a) => a.id)).toEqual([A]);
    expect(addonsFor(list, OTHER).map((a) => a.id)).toEqual([A, B]);
  });
  it("ignores add-ons that don't belong to the service", () => {
    expect(pickAddons(list, SVC, [A, B, C]).map((a) => a.id)).toEqual([A]);
  });
  it("folds price, time and name into the service", () => {
    const svc = { id: SVC, name: "Skin fade", price_cents: 4000, duration_min: 45 };
    const t = withAddons(svc, pickAddons([addon(A, { name: "Beard lineup", price_cents: 1000, extra_min: 10 }), addon(B, { name: "Hot towel", price_cents: 800, extra_min: 5 })], SVC, [A, B]));
    expect(t).toMatchObject({ id: SVC, name: "Skin fade + Beard lineup + Hot towel", price_cents: 5800, duration_min: 60 });
    expect(withAddons(svc, [])).toBe(svc);
  });
  it("builds the link trail", () => {
    expect(addTrail([])).toBe("");
    expect(addTrail([A, B])).toBe(`&add=${A},${B}`);
  });
});

describe("products", () => {
  it("only keeps active products the pro sells", () => {
    const ps: Product[] = [
      { id: A, business_id: "b", staff_id: "s", name: "Pomade", price_cents: 2200, description: "", photo_path: null, active: true, sort: 0 },
      { id: B, business_id: "b", staff_id: "s", name: "Old", price_cents: 100, description: "", photo_path: null, active: false, sort: 1 },
    ];
    expect(pickProducts(ps, [A, B, C])).toEqual([{ id: A, name: "Pomade", price_cents: 2200 }]);
  });
  it("reads saved lists safely", () => {
    expect(savedList([{ name: "Pomade", price_cents: 2200 }, { bad: 1 }])).toEqual([{ name: "Pomade", price_cents: 2200 }]);
    expect(savedList(null)).toEqual([]);
  });
});

describe("reviews", () => {
  it("names reviewers by first name and last initial", () => {
    expect(reviewAuthor("marcus  thompson")).toBe("Marcus T.");
    expect(reviewAuthor("Ana")).toBe("Ana");
    expect(reviewAuthor("  ")).toBe("Client");
  });
  it("averages to one decimal", () => {
    expect(reviewStats([{ rating: 5 }, { rating: 4 }, { rating: 5 }])).toEqual({ count: 3, avg: 4.7 });
    expect(reviewStats([])).toEqual({ count: 0, avg: 0 });
  });
  it("only lets finished, recent visits be reviewed", () => {
    const now = Date.parse("2026-12-14T00:00:00Z");
    expect(canReview({ status: "done", starts_at: "2026-12-10T17:00:00Z" }, now)).toBe(true);
    expect(canReview({ status: "booked", starts_at: "2026-12-10T17:00:00Z" }, now)).toBe(false);
    expect(canReview({ status: "no_show", starts_at: "2026-12-10T17:00:00Z" }, now)).toBe(false);
    expect(canReview({ status: "done", starts_at: "2026-09-01T17:00:00Z" }, now)).toBe(false);
  });
  it("draws stars", () => {
    expect(stars(4)).toBe("★★★★☆");
    expect(stars(4.6)).toBe("★★★★★");
  });
});
