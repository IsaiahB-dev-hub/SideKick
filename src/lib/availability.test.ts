import { describe, expect, it } from "vitest";
import { isFree, openSlots } from "./availability";

const base = { hours: { open: 540, close: 720 }, durationMin: 45, bufferMin: 0, appointments: [], blocks: [] };

describe("openSlots", () => {
  it("lists every 15 minutes that fits before closing", () => {
    const s = openSlots(base);
    expect(s[0]).toBe(540);
    expect(s.at(-1)).toBe(720 - 45);
    expect(s.length).toBe((720 - 45 - 540) / 15 + 1);
  });

  it("returns nothing on a closed day", () => {
    expect(openSlots({ ...base, hours: null })).toEqual([]);
  });

  it("keeps the buffer around existing bookings", () => {
    // Existing 10:00-10:45 booking with a 10 minute buffer is stored as 600-655.
    const d = { ...base, bufferMin: 10, appointments: [{ start: 600, end: 655 }] };
    expect(isFree(540, d)).toBe(true); // 9:00-9:45, +10 buffer ends 9:55
    expect(isFree(555, d)).toBe(false); // 9:15-10:00, +10 buffer runs into 10:00
    expect(isFree(645, d)).toBe(false); // starts inside the old booking's buffer
    expect(isFree(660, d)).toBe(true);
  });

  it("skips blocked time", () => {
    const d = { ...base, blocks: [{ start: 600, end: 660 }] };
    expect(isFree(570, d)).toBe(false);
    expect(isFree(555, d)).toBe(true);
    expect(isFree(660, d)).toBe(true);
  });

  it("hides times too soon today", () => {
    const s = openSlots({ ...base, nowMinutes: 600, leadMinutes: 30 });
    expect(s[0]).toBe(630);
  });
});
