import { describe, expect, it } from "vitest";
import { clientEmail, proEmail, type BookingFacts } from "./email";
import { icsEvent } from "./ics";

const f: BookingFacts = {
  shop: "Fade Theory", pro: "Marcus Reid", client: "Jay Smith", clientPhone: "(602) 555-0100", service: "Skin fade",
  when: "Fri, Dec 12 at 2:30 PM", price: "$40", deposit: "$10", shopPhone: "(602) 555-0199", city: "Phoenix",
  manageUrl: "https://x.test/b/abc", calendarUrl: "https://x.test/b/abc/calendar", appUrl: "https://x.test/app", note: "<b>hi</b>",
};

describe("booking emails", () => {
  it("confirms to the client with change and calendar links", () => {
    const e = clientEmail("booked", "jay@x.test", f);
    expect(e.subject).toBe("Booked: Skin fade with Marcus Reid, Fri, Dec 12 at 2:30 PM");
    expect(e.text).toContain("You're booked, Jay!");
    expect(e.text).toContain("$10 deposit paid");
    expect(e.html).toContain("https://x.test/b/abc/calendar");
  });
  it("leaves the calendar link off a cancellation", () => {
    expect(clientEmail("cancelled", "jay@x.test", f).html).not.toContain("/calendar");
  });
  it("alerts the pro and escapes client text", () => {
    const e = proEmail("booked", "m@x.test", f);
    expect(e.subject).toBe("New booking: Jay Smith, Fri, Dec 12 at 2:30 PM");
    expect(e.html).toContain("&lt;b&gt;hi&lt;/b&gt;");
    expect(e.html).not.toContain("<b>hi</b>");
  });
  it("offers to fill the spot only when a booking is cancelled", () => {
    const g = { ...f, fillUrl: "https://x.test/app/grow/gaps?day=2026-12-12&t=870" };
    expect(proEmail("cancelled", "m@x.test", g).text).toContain("Fill this spot: https://x.test/app/grow/gaps");
    expect(proEmail("cancelled", "m@x.test", f).html).not.toContain("Fill this spot");
    expect(proEmail("booked", "m@x.test", g).html).not.toContain("Fill this spot");
  });
});

describe("calendar file", () => {
  it("writes a valid event in UTC", () => {
    const ics = icsEvent({ uid: "a1", start: new Date("2026-12-12T21:30:00Z"), end: new Date("2026-12-12T22:15:00Z"), title: "Skin fade, with Marcus", location: "Fade Theory; Phoenix", now: new Date("2026-12-05T00:00:00Z") });
    expect(ics).toContain("DTSTART:20261212T213000Z\r\n");
    expect(ics).toContain("DTEND:20261212T221500Z\r\n");
    expect(ics).toContain("SUMMARY:Skin fade\\, with Marcus\r\n");
    expect(ics).toContain("LOCATION:Fade Theory\\; Phoenix\r\n");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
});

describe("pay at the shop emails", () => {
  const shop = { ...f, deposit: undefined, payAtShop: true };
  it("tells the client to pay in person", () => {
    expect(clientEmail("booked", "jay@x.test", shop).text).toContain("$40 · pay at the shop");
  });
  it("tells the pro the client pays in person", () => {
    expect(proEmail("booked", "m@x.test", shop).text).toContain("client pays at the shop");
  });
});

describe("review request email", () => {
  it("asks for an honest review with no reward and escapes names", async () => {
    const { reviewRequestEmail } = await import("./email");
    const e = reviewRequestEmail("c@example.com", { client: "Marcus Thompson", pro: "Dre <b>", shop: "Northside", service: "Skin fade", reviewUrl: "https://x.test/b/abc/review" });
    expect(e.subject).toBe("How was your visit with Dre <b>?");
    expect(e.text).toContain("honest review");
    expect(e.text).toContain("https://x.test/b/abc/review");
    expect(e.html).not.toContain("<b>?");
    expect(e.text).not.toMatch(/discount|free|reward/i);
  });
});
