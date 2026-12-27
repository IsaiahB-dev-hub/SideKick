// Rebooking nudges and the gap filler: who to message, and the words. Pure functions, easy to test.
//
// The pro sends every text from their own phone, one client at a time. The rules built in here:
// - Only clients with a finished visit in the last 18 months. Past that, the "established business
//   relationship" that lets a business text a customer under the federal telemarketing rules
//   (47 CFR 64.1200(f)(5)) has run out.
// - Never anyone who asked not to be messaged, or replied STOP.
// - A reminder to wait outside 8 AM to 9 PM (47 CFR 64.1200(c)(1)).

import { addDays, fmtDay, fmtTime } from "./time";

export type NudgeKind = "rebook" | "gap";

export const MAX_MONTHS_SINCE_VISIT = 18;
/** Days to leave someone alone after a message, whichever list it came from. */
export const COOLDOWN_DAYS: Record<NudgeKind, number> = { rebook: 14, gap: 7 };
/** How early someone shows up as "due soon". */
export const SOON_DAYS = 7;
/** Used when the service they had was deleted. */
export const DEFAULT_REBOOK_WEEKS = 4;

export type NudgeClient = {
  id: string;
  name: string;
  phone: string;
  /** Asked not to be messaged, or replied STOP. */
  optedOut: boolean;
  /** Local day (YYYY-MM-DD) of each finished visit with this pro, any order. */
  visits: { day: string; serviceId: string | null; serviceName: string }[];
  hasUpcoming: boolean;
  /** Local day of the last message from either list. */
  lastNudge: string | null;
};

export type NudgeService = { id: string; name: string; rebook_weeks: number };

export type Candidate = {
  id: string;
  name: string;
  phone: string;
  visits: number;
  lastDay: string;
  daysSince: number;
  /** Days until they're due back. Negative means overdue. */
  dueIn: number;
  serviceId: string | null;
  serviceName: string;
};

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
}

/** The first day that still counts as a recent enough visit to message about. */
export function oldestVisitDay(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 - MAX_MONTHS_SINCE_VISIT, 1));
  const lastOfMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastOfMonth));
  return first.toISOString().slice(0, 10);
}

/** Someone it's OK to message at all, with when they're due back. Null if they should be left alone. */
function candidate(c: NudgeClient, services: Map<string, NudgeService>, today: string): Candidate | null {
  if (c.optedOut || c.hasUpcoming || !c.visits.length) return null;
  const last = c.visits.reduce((a, b) => (b.day > a.day ? b : a));
  if (last.day < oldestVisitDay(today)) return null;
  const svc = last.serviceId ? services.get(last.serviceId) : undefined;
  const due = addDays(last.day, (svc?.rebook_weeks || DEFAULT_REBOOK_WEEKS) * 7);
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    visits: c.visits.length,
    lastDay: last.day,
    daysSince: daysBetween(last.day, today),
    dueIn: daysBetween(today, due),
    serviceId: svc?.id ?? null,
    serviceName: svc?.name ?? last.serviceName,
  };
}

const cooling = (c: NudgeClient, kind: NudgeKind, today: string) => !!c.lastNudge && daysBetween(c.lastNudge, today) < COOLDOWN_DAYS[kind];

/** Clients due back now, and those due within a week. Most recently due first: they're the likeliest to say yes. */
export function dueClients(clients: NudgeClient[], services: NudgeService[], today: string) {
  const byId = new Map(services.map((s) => [s.id, s]));
  const all = clients
    .filter((c) => !cooling(c, "rebook", today))
    .map((c) => candidate(c, byId, today))
    .filter((c): c is Candidate => !!c && c.dueIn <= SOON_DAYS);
  return {
    due: all.filter((c) => c.dueIn <= 0).sort((a, b) => b.dueIn - a.dueIn || b.visits - a.visits),
    soon: all.filter((c) => c.dueIn > 0).sort((a, b) => a.dueIn - b.dueIn || b.visits - a.visits),
  };
}

/**
 * Who to offer an open time to, best first: anyone due (or due within a week), then the regulars.
 * Skips people who were just in: less than half their usual wait.
 */
export function gapClients(clients: NudgeClient[], services: NudgeService[], today: string) {
  const byId = new Map(services.map((s) => [s.id, s]));
  return clients
    .filter((c) => !cooling(c, "gap", today))
    .map((c) => candidate(c, byId, today))
    .filter((c): c is Candidate => !!c && c.dueIn <= c.daysSince)
    .sort((a, b) => Number(b.dueIn <= SOON_DAYS) - Number(a.dueIn <= SOON_DAYS) || b.visits - a.visits || a.dueIn - b.dueIn);
}

export function dueLabel(dueIn: number) {
  if (dueIn === 0) return "Due today";
  if (dueIn > 0) return dueIn === 1 ? "Due tomorrow" : `Due in ${dueIn} days`;
  const late = -dueIn;
  if (late < 14) return `Due ${late} day${late === 1 ? "" : "s"} ago`;
  const weeks = Math.round(late / 7);
  return weeks < 9 ? `Due ${weeks} weeks ago` : `Due ${Math.round(late / 30)} months ago`;
}

export function agoText(days: number) {
  if (days < 14) return days === 1 ? "1 day" : `${days} days`;
  const weeks = Math.round(days / 7);
  return weeks < 9 ? `${weeks} weeks` : `${Math.round(days / 30)} months`;
}

// ---------------------------------------------------------------------------
// The words. Pros can change them; {name}, {service}, {ago}, {when} and {link} are filled in per client.
// ---------------------------------------------------------------------------
const signature = (pro: string, shop: string) => {
  const first = pro.trim().split(/\s+/)[0] || shop.trim();
  return shop.trim() && shop.trim() !== pro.trim() && shop.trim() !== first ? `${first} at ${shop.trim()}` : first;
};
const STOP_LINE = "Reply STOP and I won't send these.";

export function defaultTemplate(kind: NudgeKind, pro: string, shop: string) {
  const me = signature(pro, shop);
  return kind === "rebook"
    ? `Hey {name}, it's ${me}. It's been about {ago} since your last visit, so you're about due for your next {service}. Pick a time here: {link}\n\n${STOP_LINE}`
    : `Hey {name}, it's ${me}. I have an opening {when} for {service}. Want it? First to book gets it: {link}\n\n${STOP_LINE}`;
}

export function fillTemplate(t: string, v: Record<string, string>) {
  return t.replace(/\{(name|service|ago|when|link)\}/g, (all, k: string) => v[k] ?? all);
}

/** Opens the pro's own Messages app with the text ready. The pro still taps send. */
export function smsHref(phone: string, body: string) {
  return `sms:${phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(body)}`;
}

/** "today at 2:30 PM", "tomorrow at 10:00 AM", "Fri, Jan 2 at 1:00 PM". */
export function whenPhrase(day: string, minutes: number, today: string) {
  const d = day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : fmtDay(day);
  return `${d} at ${fmtTime(minutes)}`;
}

/** Outside 8 AM to 9 PM, texts to customers should wait. */
export function isQuietTime(minutes: number) {
  return minutes < 8 * 60 || minutes >= 21 * 60;
}

export type OpenWindow = { start: number; end: number };

/**
 * Turns a day's open start times (for the shortest service) into stretches of free time,
 * e.g. 1:00, 1:15 ... 3:45 for a 30 minute service becomes 1:00 to 4:15.
 */
export function openWindows(starts: number[], shortestMin: number, step = 15): OpenWindow[] {
  const out: OpenWindow[] = [];
  for (const t of starts) {
    const w = out[out.length - 1];
    if (w && t - (w.end - shortestMin) <= step) w.end = t + shortestMin;
    else out.push({ start: t, end: t + shortestMin });
  }
  return out;
}

/** Of the messages sent, how many clients booked after theirs. One booking counts once. */
export function bookedAfter(nudges: { client_id: string; sent_at: string }[], bookings: { client_id: string; created_at: string }[]) {
  const first = new Map<string, number>();
  for (const n of nudges) {
    const t = Date.parse(n.sent_at);
    first.set(n.client_id, Math.min(first.get(n.client_id) ?? Infinity, t));
  }
  return new Set(bookings.filter((b) => Date.parse(b.created_at) > (first.get(b.client_id) ?? Infinity)).map((b) => b.client_id)).size;
}
