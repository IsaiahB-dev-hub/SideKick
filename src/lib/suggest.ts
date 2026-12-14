import { DEMO_EXTRAS } from "./demo-pages";

/** Words that point to a craft, checked against the pro's tagline and service names. First match wins. */
const CRAFT_WORDS: [string, RegExp][] = [
  ["tattoo", /tattoo|\bink\b|flash|fine line/],
  ["massage", /massage|deep tissue|bodywork|hot stone/],
  ["lash-brow", /lash|brow/],
  ["nails", /nail|gel-?x|acrylic|manicure|pedicure|\bmani\b|\bpedi\b/],
  ["braider", /braid|knotless|\blocs?\b|retwist|cornrow|twist/],
  ["barber", /barber|fade|taper|beard|lineup|line up/],
  ["esthetician", /facial|esthetic|skin|peel|dermaplan|wax/],
  ["stylist", /stylist|blowout|balayage|color|highlight|silk press|haircut|hair/],
];

/** Best guess at a pro's craft, or null when nothing matches. */
export function guessCraft(text: string): string | null {
  const t = text.toLowerCase();
  return CRAFT_WORDS.find(([, re]) => re.test(t))?.[0] ?? null;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The pro's craft: their one-line tagline says it best, so try that before the service names. */
export function proCraft(tagline: string, serviceNames: string[]): string | null {
  return guessCraft(tagline) ?? guessCraft(serviceNames.join(" "));
}

/** Common add-ons for this craft that the pro hasn't added yet (prices are a starting point). */
export function suggestAddons(craft: string | null, have: string[]) {
  const c = craft;
  return c ? (DEMO_EXTRAS[c]?.addons ?? []).filter((a) => !have.some((h) => same(h, a.name))) : [];
}

/** Common products for this craft that the pro hasn't added yet. */
export function suggestProducts(craft: string | null, have: string[]) {
  const c = craft;
  return c ? (DEMO_EXTRAS[c]?.products ?? []).filter((p) => !have.some((h) => same(h, p.name))) : [];
}
