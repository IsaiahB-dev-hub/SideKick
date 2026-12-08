import { describe, expect, it } from "vitest";
import { handleProblem } from "./text";

describe("handleProblem", () => {
  it("refuses links that would land on one of SideKick's own pages", () => {
    for (const h of ["welcome", "forgot", "reset-password", "update-needed", "brand", "join", "app"]) expect(handleProblem(h)).toMatch(/reserved/);
  });
  it("allows a normal link", () => {
    expect(handleProblem("fade-theory")).toBeNull();
  });
});
