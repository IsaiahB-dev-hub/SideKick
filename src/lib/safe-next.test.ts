import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/app")).toBe("/app");
    expect(safeNext("/join/abc123?x=1")).toBe("/join/abc123?x=1");
  });
  it("refuses other websites", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\\/evil.com", "https://evil.com", "/\tevil", "/ /evil.com", "", null, 5]) {
      expect(safeNext(bad)).toBe("/app");
    }
  });
});
