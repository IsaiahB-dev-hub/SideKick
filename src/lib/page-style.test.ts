import { describe, expect, it } from "vitest";
import { cleanSocial, cleanWebsite, groupServices, hoursRows, pageStyle, policyItems } from "./page-style";
import type { Service } from "./types";

describe("pageStyle", () => {
  it("falls back to safe defaults when the columns aren't there yet", () => {
    const st = pageStyle({});
    expect(st.layout).toBe("signature");
    expect(st.theme).toBe("auto");
    expect(st.accent.key).toBe("brand");
    expect(st.goodToKnow).toEqual([]);
  });
  it("reads saved values and ignores unknown ones", () => {
    const st = pageStyle({ page_layout: "lookbook", page_theme: "dark", page_accent: "sage", good_to_know: "a\n\n b \nc" });
    expect(st).toMatchObject({ layout: "lookbook", theme: "dark" });
    expect(st.accent.key).toBe("sage");
    expect(st.goodToKnow).toEqual(["a", "b", "c"]);
    expect(pageStyle({ page_accent: "neon" }).accent.key).toBe("brand");
  });
});

describe("cleanSocial", () => {
  it("accepts handles and profile links", () => {
    expect(cleanSocial("@dre.cuts")).toBe("dre.cuts");
    expect(cleanSocial("https://www.instagram.com/studio_jordan/?hl=en")).toBe("studio_jordan");
    expect(cleanSocial("https://www.tiktok.com/@dre.cuts")).toBe("dre.cuts");
  });
  it("rejects anything that isn't a handle", () => {
    expect(cleanSocial("javascript:alert(1)")).toBe("");
    expect(cleanSocial("two words")).toBe("");
  });
});

describe("cleanWebsite", () => {
  it("adds https and keeps normal links", () => {
    expect(cleanWebsite("studiojordan.com")).toBe("https://studiojordan.com/");
    expect(cleanWebsite("http://a.co/book")).toBe("http://a.co/book");
  });
  it("blocks other schemes and junk", () => {
    expect(cleanWebsite("javascript:alert(1)")).toBe("");
    expect(cleanWebsite("data:text/html,hi")).toBe("");
    expect(cleanWebsite("localhost")).toBe("");
    expect(cleanWebsite("https://user:pw@a.co")).toBe("");
  });
});

describe("policyItems", () => {
  it("shows a flat deposit with its cents", () => {
    const items = policyItems({ deposit_type: "flat", deposit_value: 1250, cancel_window_hours: 24, no_show_pct: 0 });
    expect(items[0].text).toContain("$12.50");
  });
  it("matches the enforced settings", () => {
    const items = policyItems({ deposit_type: "flat", deposit_value: 2000, cancel_window_hours: 24, no_show_pct: 50 });
    expect(items.map((i) => i.text)).toEqual([
      "A $20 deposit holds your spot and comes off your total.",
      "Free to cancel or reschedule up to 24 hours before.",
      "No-shows are charged 50% of the service, and the deposit counts toward it.",
    ]);
    expect(policyItems({ deposit_type: "pct", deposit_value: 0, cancel_window_hours: 12, no_show_pct: 0 })).toHaveLength(2);
  });
});

describe("groupServices", () => {
  it("keeps order, merges headings case-insensitively, puts unheaded first", () => {
    const s = (name: string, category: string) => ({ id: name, name, category }) as Service;
    const g = groupServices([s("a", "Cuts"), s("b", ""), s("c", "cuts"), s("d", "Beard")]);
    expect(g.map((x) => [x.name, x.items.map((i) => i.id)])).toEqual([["", ["b"]], ["Cuts", ["a", "c"]], ["Beard", ["d"]]]);
  });
});

describe("hoursRows", () => {
  it("starts Monday and shows closed days", () => {
    const rows = hoursRows({ 0: null, 1: { open: 540, close: 1080 }, 2: null, 3: null, 4: null, 5: null, 6: null });
    expect(rows[0]).toMatchObject({ day: "Mon", text: "9 AM – 6 PM" });
    expect(rows[6]).toMatchObject({ day: "Sun", text: "Closed" });
  });
});

describe("website layout settings", () => {
  it("reads the layout and site settings with safe defaults", async () => {
    const { pageStyle } = await import("./page-style");
    const st = pageStyle({ page_layout: "website", site_font: "serif", site_button: "pill", site_hidden: ["shop", "nope"], site_name: "Dre Cuts" });
    expect(st.layout).toBe("website");
    expect(st.site).toEqual({ name: "Dre Cuts", sub: "", font: "serif", button: "pill", hidden: ["shop"] });
    expect(pageStyle({}).site).toEqual({ name: "", sub: "", font: "thin", button: "outline", hidden: [] });
    expect(pageStyle({ page_layout: "weird" as never }).layout).toBe("signature");
  });
  it("cleans Facebook links", async () => {
    const { cleanFacebook } = await import("./page-style");
    expect(cleanFacebook("https://www.facebook.com/dre.cuts/?ref=x")).toBe("dre.cuts");
    expect(cleanFacebook("@dre-cuts")).toBe("dre-cuts");
    expect(cleanFacebook("https://facebook.com/profile.php?id=1")).toBe("");
    expect(cleanFacebook("javascript:alert(1)")).toBe("");
  });
});
