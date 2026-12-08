import { describe, expect, it } from "vitest";
import { isNativeAppUA } from "./native";

describe("isNativeAppUA", () => {
  it("spots the iPhone app", () => {
    expect(isNativeAppUA("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 SideKickApp/1.0 (iOS)")).toBe(true);
  });
  it("ignores Safari and empty agents", () => {
    expect(isNativeAppUA("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe(false);
    expect(isNativeAppUA(null)).toBe(false);
    expect(isNativeAppUA("")).toBe(false);
  });
});
