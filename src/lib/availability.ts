// Works out which start times a client can book. Pure functions, so they're easy to test.

export type Interval = { start: number; end: number }; // minutes after local midnight

export type DayInput = {
  hours: { open: number; close: number } | null; // null = closed
  durationMin: number;
  bufferMin: number;
  /** Booked appointments that day, as [start, blocked_until): the end already includes their buffer. */
  appointments: Interval[];
  /** Blocked-off time that day. */
  blocks: Interval[];
  /** If the day is today: minutes after midnight right now. Undefined for future days. */
  nowMinutes?: number;
  /** How soon a client can book, in minutes from now. */
  leadMinutes?: number;
  step?: number;
};

export function isFree(start: number, d: DayInput) {
  const end = start + d.durationMin;
  if (!d.hours || start < d.hours.open || end > d.hours.close) return false;
  const b = d.bufferMin;
  // Existing bookings carry their own buffer (their end is blocked_until). The new booking
  // needs its buffer before the next one starts. This matches the database's no-overlap rule.
  for (const a of d.appointments) if (start < a.end && a.start < end + b) return false;
  for (const k of d.blocks) if (start < k.end && k.start < end) return false;
  return true;
}

export function openSlots(d: DayInput): number[] {
  const out: number[] = [];
  if (!d.hours) return out;
  const step = d.step ?? 15;
  const earliest = d.nowMinutes === undefined ? -Infinity : d.nowMinutes + (d.leadMinutes ?? 30);
  for (let t = d.hours.open; t + d.durationMin <= d.hours.close; t += step) {
    if (t < earliest) continue;
    if (isFree(t, d)) out.push(t);
  }
  return out;
}

/** Clip an absolute [startMs, endMs) range to one local day, in minutes. */
export function clipToDay(startMs: number, endMs: number, dayStartMs: number, dayEndMs: number): Interval | null {
  const s = Math.max(startMs, dayStartMs);
  const e = Math.min(endMs, dayEndMs);
  if (e <= s) return null;
  return { start: Math.round((s - dayStartMs) / 60000), end: Math.round((e - dayStartMs) / 60000) };
}
