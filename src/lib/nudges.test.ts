import { describe, expect, it } from "vitest";
import { bookedAfter, defaultTemplate, dueClients, dueLabel, fillTemplate, gapClients, isQuietTime, oldestVisitDay, openWindows, smsHref, whenPhrase, type NudgeClient } from "./nudges";
import { addDays } from "./time";

const today = "2026-12-27";
const services = [
  { id: "cut", name: "Haircut", rebook_weeks: 3 },
  { id: "color", name: "Color", rebook_weeks: 8 },
];
const client = (id: string, daysAgo: number[], o: Partial<NudgeClient> = {}, serviceId = "cut"): NudgeClient => ({
  id, name: id, phone: "6025550100", optedOut: false, hasUpcoming: false, lastNudge: null,
  visits: daysAgo.map((d) => ({ day: addDays(today, -d), serviceId, serviceName: "Haircut" })), ...o,
});
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("who is due back", () => {
  it("uses each service's rebook weeks from the latest visit", () => {
    const r = dueClients([client("today", [21, 60]), client("late", [40]), client("soon", [16]), client("fresh", [5, 90]), client("color", [40], {}, "color")], services, today);
    expect(ids(r.due)).toEqual(["today", "late"]);
    expect(ids(r.soon)).toEqual(["soon"]);
    expect(r.due[0]).toMatchObject({ dueIn: 0, visits: 2, daysSince: 21 });
  });
  it("falls back to 4 weeks when the service is gone", () => {
    const r = dueClients([client("gone", [28], {}, "deleted")], services, today);
    expect(r.due[0]).toMatchObject({ dueIn: 0, serviceId: null, serviceName: "Haircut" });
  });
  it("never lists people who opted out, are booked, were just messaged, or have no visits", () => {
    const list = [
      client("stop", [30], { optedOut: true }),
      client("booked", [30], { hasUpcoming: true }),
      client("messaged", [30], { lastNudge: addDays(today, -13) }),
      client("imported", []),
      client("again", [30], { lastNudge: addDays(today, -14) }),
    ];
    expect(ids(dueClients(list, services, today).due)).toEqual(["again"]);
    expect(ids(gapClients(list.slice(0, 2), services, today))).toEqual([]);
  });
  it("stops 18 months after the last visit", () => {
    expect(oldestVisitDay(today)).toBe("2025-06-27");
    expect(oldestVisitDay("2026-08-31")).toBe("2025-02-28");
    const at = (day: string) => client(day, [], { visits: [{ day, serviceId: "cut", serviceName: "Haircut" }] });
    expect(ids(dueClients([at("2025-06-27"), at("2025-06-26")], services, today).due)).toEqual(["2025-06-27"]);
  });
});

describe("who to offer an open time", () => {
  it("puts due clients first, then regulars, and skips people who were just in", () => {
    const r = gapClients([client("regular", [12, 33, 54]), client("due", [25]), client("justin", [3, 24, 45, 66])], services, today);
    expect(ids(r)).toEqual(["due", "regular"]);
  });
});

describe("open windows", () => {
  it("joins back-to-back start times and splits around bookings", () => {
    expect(openWindows([540, 555, 570, 720], 30)).toEqual([{ start: 540, end: 600 }, { start: 720, end: 750 }]);
    expect(openWindows([], 30)).toEqual([]);
  });
});

describe("the words", () => {
  it("fills in the client's details and always says how to stop", () => {
    const t = defaultTemplate("rebook", "Marcus Reid", "Fade Theory");
    const s = fillTemplate(t, { name: "Jay", ago: "3 weeks", service: "Haircut", link: "https://x.test/fade" });
    expect(s).toContain("Hey Jay, it's Marcus at Fade Theory. It's been about 3 weeks");
    expect(s).toContain("Reply STOP");
    expect(s).not.toContain("{");
    expect(defaultTemplate("gap", "Marcus Reid", "Marcus Reid")).toContain("it's Marcus. I have an opening {when}");
  });
  it("doesn't re-fill placeholders that came from a client's details", () => {
    expect(fillTemplate("{name} {link}", { name: "{link}", link: "L" })).toBe("{link} L");
  });
  it("opens the pro's own Messages app", () => {
    expect(smsHref("(602) 555-0100", "Hi & bye")).toBe("sms:6025550100?&body=Hi%20%26%20bye");
  });
  it("says when in plain words", () => {
    expect(whenPhrase(today, 870, today)).toBe("today at 2:30 PM");
    expect(whenPhrase(addDays(today, 1), 600, today)).toBe("tomorrow at 10:00 AM");
    expect([dueLabel(0), dueLabel(1), dueLabel(-1), dueLabel(-21)]).toEqual(["Due today", "Due tomorrow", "Due 1 day ago", "Due 3 weeks ago"]);
  });
  it("knows texting hours", () => {
    expect([479, 480, 1259, 1260].map(isQuietTime)).toEqual([true, false, false, true]);
  });
});

it("counts each client who booked after a message once", () => {
  const n = [{ client_id: "a", sent_at: "2026-12-10T10:00:00Z" }, { client_id: "b", sent_at: "2026-12-10T10:00:00Z" }];
  const b = [
    { client_id: "a", created_at: "2026-12-11T10:00:00Z" }, { client_id: "a", created_at: "2026-12-12T10:00:00Z" },
    { client_id: "b", created_at: "2026-12-09T10:00:00Z" }, { client_id: "c", created_at: "2026-12-12T10:00:00Z" },
  ];
  expect(bookedAfter(n, b)).toBe(1);
});
