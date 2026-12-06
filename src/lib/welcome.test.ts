import { describe, expect, it } from "vitest";
import { firstMoves, welcomeEmail, welcomeStillOpen, WELCOME_WINDOW_MS } from "./welcome";

const facts = {
  to: "m@x.test", proName: "Marcus Reid", businessName: "Fade <Theory>", link: "https://sidekickbooking.com/fade-theory",
  appUrl: "https://sidekickbooking.com/app", siteUrl: "https://sidekickbooking.com", plansOpenOn: "Dec 14", founderSpotsLeft: 7,
};

describe("welcome email", () => {
  it("greets by first name with the link, tips and launch notes", () => {
    const e = welcomeEmail(facts);
    expect(e.subject).toBe("Welcome to SideKick, Marcus 🎉");
    expect(e.text).toContain("Your booking link: https://sidekickbooking.com/fade-theory");
    expect(e.text).toContain("3 quick tips");
    expect(e.text).toContain("Plans open Dec 14");
    expect(e.text).toContain("Only 7 founding spots are left");
    expect(e.html).toContain("https://sidekickbooking.com/brand/icon-192.png");
    expect(e.html).toContain("Fade &lt;Theory&gt;");
    expect(e.html).not.toContain("Fade <Theory>");
  });
  it("leaves out launch notes once plans are open and spots are gone", () => {
    const e = welcomeEmail({ ...facts, plansOpenOn: null, founderSpotsLeft: 0 });
    expect(e.text).not.toContain("Plans open");
    expect(e.text).not.toContain("founding");
  });
});

describe("welcome screen", () => {
  it("shows for two days after setup", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    expect(welcomeStillOpen("2026-12-06T11:00:00Z", now)).toBe(true);
    expect(welcomeStillOpen(new Date(now - WELCOME_WINDOW_MS - 1).toISOString(), now)).toBe(false);
    expect(welcomeStillOpen(null, now)).toBe(true);
  });
  it("checks off what's done and fits owners and team members", () => {
    const base = { isOwner: true, photos: 3, hasAvatar: true, clients: 0, stripeReady: true, usesShopStripe: false, teamSize: 1 };
    const owner = firstMoves(base);
    expect(owner.find((m) => m.id === "photos")?.done).toBe(true);
    expect(owner.find((m) => m.id === "stripe")?.done).toBe(true);
    expect(owner.find((m) => m.id === "clients")?.done).toBe(false);
    const barber = firstMoves({ ...base, isOwner: false, usesShopStripe: true });
    expect(barber.map((m) => m.id)).not.toContain("team");
    expect(barber.map((m) => m.id)).not.toContain("stripe");
  });
});

describe("welcome email footer", () => {
  it("says why it was sent and names the company", () => {
    const e = welcomeEmail({ to: "a@b.co", proName: "Dee", businessName: "Dee Cuts", link: "https://x.co/dee", appUrl: "https://x.co/app", siteUrl: "https://x.co", plansOpenOn: null, founderSpotsLeft: null });
    expect(e.html).toContain("because you created a SideKick account");
    expect(e.html).toContain("SideKick Booking LLC");
    expect(e.text).toContain("SideKick Booking LLC");
  });
});
