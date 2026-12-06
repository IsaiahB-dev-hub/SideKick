import { describe, expect, it } from "vitest";
import { csvField, spotNumber, spotsLeft, toCsv } from "./founders";

describe("founders", () => {
  it("counts spots left and never goes negative", () => {
    expect(spotsLeft(0, 25)).toBe(25);
    expect(spotsLeft(24, 25)).toBe(1);
    expect(spotsLeft(30, 25)).toBe(0);
  });

  it("numbers founders in claim order", () => {
    const claims = ["2026-12-06T10:00:00Z", "2026-12-06T09:00:00Z", "2026-12-06T11:00:00Z"];
    expect(spotNumber("2026-12-06T09:00:00Z", claims)).toBe(1);
    expect(spotNumber("2026-12-06T11:00:00Z", claims)).toBe(3);
  });

  it("writes safe CSV", () => {
    expect(csvField("Fade, Theory")).toBe('"Fade, Theory"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvField("+1 (602) 555-0100")).toBe("+1 (602) 555-0100");
    expect(toCsv([["a", "b"], ["c", ""]])).toBe("a,b\r\nc,\r\n");
  });
});
