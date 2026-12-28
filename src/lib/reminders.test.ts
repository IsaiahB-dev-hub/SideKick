import { describe, expect, it } from "vitest";
import { reminderDueAt, reminderLeadHours, shouldRemindNow } from "./reminders";
import { reminderEmail, type BookingFacts } from "./email";

const tz = "America/Phoenix"; // UTC-7 all year
const appt = (starts_at: string, cancel_window_hours = 24, timezone = tz) => ({ starts_at, cancel_window_hours, timezone });
const at = (iso: string) => Date.parse(iso);

describe("reminder timing", () => {
  it("goes out before the free-cancel window closes, up to 2 days ahead", () => {
    expect(reminderLeadHours(0)).toBe(24);
    expect(reminderLeadHours(12)).toBe(24);
    expect(reminderLeadHours(24)).toBe(27);
    expect(reminderLeadHours(168)).toBe(48);
  });
  it("is due 27 hours before a 2:30 PM visit with a 24-hour window", () => {
    expect(reminderDueAt("2027-01-08T14:30:00-07:00", 24, tz)).toBe(at("2027-01-07T11:30:00-07:00"));
  });
  it("moves a middle-of-the-night reminder to 8 PM the evening before", () => {
    expect(reminderDueAt("2027-01-08T09:00:00-07:00", 24, tz)).toBe(at("2027-01-06T20:00:00-07:00"));
    // 11 PM lands on that same evening, not the next one.
    expect(reminderDueAt("2027-01-08T02:00:00-07:00", 24, tz)).toBe(at("2027-01-06T20:00:00-07:00"));
  });
  it("sends only once it's due", () => {
    const a = appt("2027-01-08T14:30:00-07:00");
    expect(shouldRemindNow(a, at("2027-01-07T11:29:00-07:00"))).toBe(false);
    expect(shouldRemindNow(a, at("2027-01-07T11:30:00-07:00"))).toBe(true);
  });
  it("catches up late, but not at night or in the last 2 hours", () => {
    const a = appt("2027-01-08T14:30:00-07:00");
    expect(shouldRemindNow(a, at("2027-01-07T22:00:00-07:00"))).toBe(false);
    expect(shouldRemindNow(a, at("2027-01-08T08:00:00-07:00"))).toBe(true);
    expect(shouldRemindNow(a, at("2027-01-08T13:00:00-07:00"))).toBe(false);
  });
  it("uses the shop's own clock, including daylight saving", () => {
    // New York springs forward on Mar 14, 2027.
    const a = appt("2027-03-14T14:00:00-04:00", 24, "America/New_York");
    expect(reminderDueAt(a.starts_at, 24, a.timezone)).toBe(at("2027-03-13T10:00:00-05:00"));
  });
});

const f: BookingFacts = {
  shop: "Fade Theory", pro: "Marcus Reid", client: "Jay Smith", clientPhone: "(602) 555-0100", service: "Skin fade",
  when: "Fri, Jan 8 at 2:30 PM", price: "$40", deposit: "$10", city: "Phoenix",
  manageUrl: "https://x.test/b/abc", calendarUrl: "https://x.test/b/abc/calendar", appUrl: "https://x.test/app",
};

describe("reminder email", () => {
  it("says when, and until when it's free to change", () => {
    const e = reminderEmail("jay@x.test", { ...f, freeUntil: "Thu, Jan 7 at 2:30 PM" });
    expect(e.subject).toBe("Reminder: Skin fade with Marcus Reid, Fri, Jan 8 at 2:30 PM");
    expect(e.text).toContain("for free until Thu, Jan 7 at 2:30 PM");
    expect(e.html).toContain("https://x.test/b/abc");
  });
  it("doesn't promise a free change once the window has closed", () => {
    expect(reminderEmail("jay@x.test", f).text).not.toContain("for free");
  });
});
