import { describe, expect, it } from "vitest";
import { block, buildReply, contactId, detectAsk, detectChannel, flatReply, hoursLines, looksLikeKey, newApiKey, spread, trackReply, whenText, type ChairInfo, type ReplyData } from "./manychat";
import { randomBytes } from "node:crypto";

const hours = { 0: null, 1: { open: 540, close: 1080 }, 2: { open: 540, close: 1080 }, 3: { open: 540, close: 1080 }, 4: { open: 540, close: 1080 }, 5: { open: 540, close: 1080 }, 6: { open: 600, close: 960 } };

function chair(name: string, over: Partial<ChairInfo> = {}): ChairInfo {
  return {
    name,
    url: `https://sk.test/shop/${name.toLowerCase()}`,
    services: [
      { id: "s1", name: "Cut", priceCents: 4000, durationMin: 45, next: { day: "2026-12-05", minutes: 870 } },
      { id: "s2", name: "Cut + beard", priceCents: 5500, durationMin: 60, next: { day: "2026-12-06", minutes: 600 } },
    ],
    hours,
    soon: { day: "2026-12-05", times: [870, 885, 900, 930, 960] },
    ...over,
  };
}
const solo: ReplyData = { businessName: "Fresh Cuts", today: "2026-12-05", chairs: [chair("Dre")], shopUrl: "https://sk.test/shop" };
const shop: ReplyData = { ...solo, chairs: [chair("Dre"), chair("Mia", { soon: { day: "2026-12-05", times: [600] } })] };

describe("detectAsk", () => {
  it("reads what the client typed", () => {
    expect(detectAsk("BOOK")).toBe("book");
    expect(detectAsk("how much for a fade?")).toBe("price");
    expect(detectAsk("PRICE")).toBe("price");
    expect(detectAsk("what are your hours")).toBe("hours");
    expect(detectAsk("u got anything today?")).toBe("today");
    expect(detectAsk("")).toBe("book");
    expect(detectAsk("hey", "hours")).toBe("hours");
  });
});

describe("contact and channel", () => {
  it("takes only a numeric ManyChat id", () => {
    expect(contactId({ id: "123456789012345678" })).toBe("123456789012345678");
    expect(contactId({ id: "abc" })).toBeNull();
    expect(contactId(null, "42")).toBe("42");
  });
  it("tells Instagram from Messenger", () => {
    expect(detectChannel(null, { id: "1", ig_id: 99, ig_username: "joe" })).toBe("ig");
    expect(detectChannel(null, { id: "1", ig_id: null, ig_username: null })).toBe("fb");
    expect(detectChannel("fb", { ig_id: 5 })).toBe("fb");
    expect(detectChannel(null, null)).toBe("ig");
  });
  it("makes keys that look right", () => {
    expect(looksLikeKey(newApiKey(randomBytes))).toBe(true);
    expect(looksLikeKey("skmc_nope")).toBe(false);
  });
});

describe("formatting", () => {
  it("groups hours", () => {
    expect(hoursLines(hours)).toEqual(["Mon–Fri: 9 AM–6 PM", "Sat: 10 AM–4 PM", "Sun: closed"]);
  });
  it("says when", () => {
    expect(whenText("2026-12-05", 870, "2026-12-05")).toBe("Today 2:30 PM");
    expect(whenText("2026-12-06", 600, "2026-12-05")).toBe("Tomorrow 10 AM");
    expect(whenText("2026-12-09", 600, "2026-12-05")).toBe("Wed, Dec 9, 10 AM");
  });
  it("spreads offered times out", () => {
    expect(spread([870, 885, 900, 930, 960], 3)).toEqual([870, 930]);
  });
});

describe("buildReply", () => {
  it("book: a card per service with next opening", () => {
    const m = buildReply("book", solo);
    expect(m[1].type).toBe("cards");
    if (m[1].type !== "cards") return;
    expect(m[1].elements).toHaveLength(2);
    expect(m[1].elements[0].title).toBe("Cut · $40");
    expect(m[1].elements[0].subtitle).toContain("Next: Today 2:30 PM");
    expect(m[1].elements[0].buttons![0].url).toBe("https://sk.test/shop/dre?service=s1");
  });
  it("book: one reply also carries hours and the next opening", () => {
    const m = buildReply("book", solo);
    expect(m[0].type === "text" && m[0].text).toContain("Mon–Fri: 9 AM–6 PM\nSat: 10 AM–4 PM\nSun: closed");
    expect(m[0].type === "text" && m[0].text).toContain("Next opening: Today 2:30 PM");
  });
  it("book in a shop: a card per person", () => {
    const m = buildReply("book", shop);
    if (m[1].type !== "cards") throw new Error("cards expected");
    expect(m[1].elements.map((e) => e.title)).toEqual(["Dre", "Mia"]);
  });
  it("price lists services", () => {
    const m = buildReply("price", solo);
    expect(m[0].type === "text" && m[0].text).toContain("Cut + beard · $55 · 1 hr");
  });
  it("today offers tap-to-book times", () => {
    const m = buildReply("today", solo);
    if (m[0].type !== "text") throw new Error("text expected");
    expect(m[0].buttons!.map((b) => b.caption)).toEqual(["2:30 PM", "3:30 PM", "Other services"]);
    expect(m[0].buttons![0].url).toBe("https://sk.test/shop/dre?service=s1&day=2026-12-05&time=870");
  });
  it("today in a shop: soonest person first", () => {
    const m = buildReply("today", shop);
    if (m[0].type !== "text") throw new Error("text expected");
    expect(m[0].buttons![0].caption).toBe("Mia 10 AM");
  });
  it("no services yet", () => {
    const m = buildReply("book", { ...solo, chairs: [chair("Dre", { services: [] })] });
    expect(m[0].type === "text" && m[0].text).toContain("isn't open yet");
  });
  it("buttons stay within ManyChat limits", () => {
    for (const ask of ["book", "price", "hours", "today"] as const)
      for (const d of [solo, shop])
        for (const m of buildReply(ask, d)) {
          if (m.type === "text") expect((m.buttons ?? []).length).toBeLessThanOrEqual(3);
          for (const b of m.type === "text" ? m.buttons ?? [] : m.elements.flatMap((e) => e.buttons ?? [])) expect(b.caption.length).toBeLessThanOrEqual(20);
        }
  });
});

describe("tracking and output", () => {
  it("tags every link with the DM source and contact", () => {
    const m = trackReply(buildReply("book", solo), { channel: "ig", mc: "777", name: "Joe Smith" });
    if (m[1].type !== "cards") throw new Error();
    const u = new URL(m[1].elements[0].buttons![0].url);
    expect(u.searchParams.get("src")).toBe("ig");
    expect(u.searchParams.get("mc")).toBe("777");
    expect(u.searchParams.get("name")).toBe("Joe Smith");
    expect(u.searchParams.get("service")).toBe("s1");
  });
  it("Instagram blocks say so; Messenger blocks don't", () => {
    expect(block("ig", []).content.type).toBe("instagram");
    expect(block("fb", []).content.type).toBeUndefined();
    expect(block("ig", []).version).toBe("v2");
  });
  it("flat fields for the fallback setup", () => {
    const f = flatReply(buildReply("book", solo));
    expect(f.link).toBe("https://sk.test/shop/dre");
    expect(f.reply).toContain("Cut · $40");
  });
});
