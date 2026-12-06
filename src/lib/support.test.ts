import { describe, expect, it } from "vitest";
import { cleanSupportMessage, SUPPORT_INSTAGRAM_URL, topicLabel } from "./support";

describe("support form", () => {
  it("keeps a good message and trims extra spaces", () => {
    expect(cleanSupportMessage("billing", "  My   card\r\n\r\n\r\n\r\ngot charged twice  ")).toEqual({ topic: "billing", message: "My card\n\ngot charged twice" });
  });

  it("falls back to 'other' for an unknown topic", () => {
    expect(cleanSupportMessage("hack", "Hello there")).toEqual({ topic: "other", message: "Hello there" });
  });

  it("asks for more when the message is empty or too long", () => {
    expect(cleanSupportMessage("question", "  ")).toHaveProperty("error");
    expect(cleanSupportMessage("question", "x".repeat(4001))).toHaveProperty("error");
  });

  it("labels topics and links Instagram", () => {
    expect(topicLabel("problem")).toBe("Something isn't working");
    expect(topicLabel("nope")).toBe("Something else");
    expect(SUPPORT_INSTAGRAM_URL).toBe("https://instagram.com/sidekickbooking");
  });
});
