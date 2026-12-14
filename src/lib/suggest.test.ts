import { describe, expect, it } from "vitest";
import { guessCraft, proCraft, suggestAddons, suggestProducts } from "./suggest";

describe("guessCraft", () => {
  it("reads the craft from a tagline or service names", () => {
    expect(guessCraft("Barber · Fades, tapers")).toBe("barber");
    expect(guessCraft("Gel-X full set, fill")).toBe("nails");
    expect(guessCraft("Classic full set lashes")).toBe("lash-brow");
    expect(guessCraft("Knotless braids")).toBe("braider");
    expect(guessCraft("Deep tissue 60")).toBe("massage");
    expect(guessCraft("Custom facial")).toBe("esthetician");
    expect(guessCraft("Fine line tattoo")).toBe("tattoo");
    expect(guessCraft("Blowout and color")).toBe("stylist");
    expect(guessCraft("Dog grooming")).toBeNull();
    expect(guessCraft("Skin fade, classic taper")).toBe("barber");
  });
  it("trusts the tagline over service names", () => {
    expect(proCraft("Esthetician", ["Skin fade"])).toBe("esthetician");
    expect(proCraft("", ["Gel-X fill"])).toBe("nails");
  });
});

describe("suggestions", () => {
  it("leaves out ones the pro already has, ignoring case", () => {
    const all = suggestAddons("barber", []);
    expect(all.length).toBeGreaterThan(1);
    const rest = suggestAddons("barber", [all[0].name.toUpperCase()]);
    expect(rest.map((a) => a.name)).not.toContain(all[0].name);
    expect(suggestProducts(null, [])).toEqual([]);
  });
});
