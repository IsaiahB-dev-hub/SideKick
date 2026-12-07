import { describe, expect, it } from "vitest";
import { pageName, previousEntry, recordNav, type NavEntry } from "./nav-memory";

const e = (url: string): NavEntry => ({ path: url.split("?")[0], url });

describe("nav memory", () => {
  it("pushes new pages and replaces the same page", () => {
    let s = recordNav([], e("/app"));
    s = recordNav(s, e("/app?day=2026-12-08"));
    s = recordNav(s, e("/app/clients/1"));
    expect(s.map((x) => x.url)).toEqual(["/app?day=2026-12-08", "/app/clients/1"]);
  });
  it("drops the last page when the person goes back", () => {
    let s = [e("/app"), e("/app/settings"), e("/app/help")];
    s = recordNav(s, e("/app/settings"));
    expect(s.map((x) => x.url)).toEqual(["/app", "/app/settings"]);
  });
  it("finds the page before, whether or not the current one is recorded yet", () => {
    const s = [e("/app?day=2026-12-08"), e("/app/clients/1")];
    expect(previousEntry(s, "/app/clients/1")?.url).toBe("/app?day=2026-12-08");
    expect(previousEntry(s.slice(0, 1), "/app/clients/1")?.url).toBe("/app?day=2026-12-08");
    expect(previousEntry([e("/app/help")], "/app/help")).toBeNull();
  });
  it("names pages", () => {
    expect(pageName("/app")).toBe("Calendar");
    expect(pageName("/app/clients/abc")).toBe("Client");
    expect(pageName("/dre")).toBe("Back");
  });
});
