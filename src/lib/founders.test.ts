import { describe, expect, it } from "vitest";
import { csvField, dayLabel, founderDeadline, founderOfferShort, founderStage, spotNumber, spotsLeft, toCsv } from "./founders";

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

  it("describes the offer from the constants", () => {
    expect(founderOfferShort(20)).toBe("20% off Solo, Pro or Shop");
  });

  it("gives early claimers the fixed deadline and late ones a week", () => {
    const fixed = "2026-12-21T23:59:59-07:00";
    expect(dayLabel(founderDeadline("2026-12-06T10:00:00Z", fixed, 7))).toBe("Dec 21");
    expect(dayLabel(founderDeadline("2026-12-20T18:00:00Z", fixed, 7))).toBe("Dec 27");
  });

  it("works out where each founder stands", () => {
    const row = { kind: "founder" as const, claimed_at: "2026-12-06T10:00:00Z", code_sent_at: null };
    const before = Date.parse("2026-12-15T12:00:00Z");
    const after = Date.parse("2026-12-23T12:00:00Z");
    expect(founderStage(row, false, before)).toBe("claimed");
    expect(founderStage({ ...row, code_sent_at: "2026-12-14T10:00:00Z" }, false, before)).toBe("code_sent");
    expect(founderStage(row, true, after)).toBe("subscribed");
    expect(founderStage(row, false, after)).toBe("expired");
    expect(founderStage({ ...row, kind: "released" }, false, after)).toBe("released");
    expect(founderStage({ ...row, kind: "waitlist" }, false, after)).toBe("waitlist");
  });
});

