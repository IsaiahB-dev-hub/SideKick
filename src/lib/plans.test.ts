import { describe, expect, it } from "vitest";
import { PLANS } from "./plans";

describe("plans", () => {
  it("only tags features the plan actually lists", () => {
    for (const p of PLANS) for (const f of p.soon ?? []) expect(p.feats).toContain(f);
  });
});
