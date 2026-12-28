// When a client's email reminder goes out. Pure date math, so it can be tested.
import { addDays, zonedParts, zonedToUtc } from "./time";

const HOUR = 3600e3;
/** Reminders only go out between 8 AM and 9 PM, shop time. */
const DAY_START = 8 * 60;
const DAY_END = 21 * 60;
/** Too close to the appointment to be useful. */
const MIN_NOTICE_HOURS = 2;

/**
 * How many hours ahead to remind. Normally a day. If the shop's free-cancel window is about that
 * long or longer, it goes out 3 hours before the window closes, so a client who can't make it can
 * still change it for free and the pro gets time to fill the spot. Never more than 2 days ahead.
 */
export function reminderLeadHours(cancelWindowHours: number) {
  return Math.min(48, Math.max(24, cancelWindowHours + 3));
}

/** The moment a reminder is due. One that would land at night goes out at 8 PM the evening before. */
export function reminderDueAt(startsAt: string, cancelWindowHours: number, tz: string): number {
  const due = Date.parse(startsAt) - reminderLeadHours(cancelWindowHours) * HOUR;
  const z = zonedParts(new Date(due), tz);
  if (z.minutes >= DAY_START && z.minutes < DAY_END) return due;
  return zonedToUtc(z.minutes < DAY_START ? addDays(z.day, -1) : z.day, 20 * 60, tz).getTime();
}

export function shouldRemindNow(a: { starts_at: string; cancel_window_hours: number; timezone: string }, now = Date.now()) {
  if (Date.parse(a.starts_at) - now < MIN_NOTICE_HOURS * HOUR) return false;
  const local = zonedParts(new Date(now), a.timezone).minutes;
  if (local < DAY_START || local >= DAY_END) return false;
  return now >= reminderDueAt(a.starts_at, a.cancel_window_hours, a.timezone);
}
