// When paid plans open. Before then nobody can buy a plan (except emails in ADMIN_EMAILS, for testing).
// No database or Stripe calls here, so it can be tested and used on any page.

/** Default opening moment: Dec 14, 2026 at midnight, Arizona time (Arizona has no daylight saving, so always -07:00). */
export const DEFAULT_PLANS_OPEN_AT = "2026-12-14T00:00:00-07:00";
const PHOENIX_OFFSET = "-07:00";

/**
 * When plans open, as ms since 1970. Set PLANS_OPEN_AT in Vercel to change it:
 *   "now" (or "open")      plans are open right away
 *   "2026-12-20"           midnight that day, Arizona time
 *   "2026-12-14T09:00"     that time, Arizona time
 * Blank or unreadable means the default, Dec 14.
 */
export function plansOpenAt(env = process.env.PLANS_OPEN_AT): number {
  const v = (env ?? "").trim();
  if (/^(now|open|yes|true)$/i.test(v)) return 0;
  const fallback = Date.parse(DEFAULT_PLANS_OPEN_AT);
  if (!v) return fallback;
  let iso = v;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) iso = `${v}T00:00:00${PHOENIX_OFFSET}`;
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v)) iso = `${v}${v.length === 16 ? ":00" : ""}${PHOENIX_OFFSET}`;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? fallback : t;
}

/** True once plans can be bought. */
export function plansOpen(now = Date.now(), openAt = plansOpenAt()) {
  return now >= openAt;
}

/** "Dec 14" (Arizona time), for "Plans open Dec 14". */
export function plansOpenLabel(openAt = plansOpenAt()) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" }).format(openAt);
}

export const plansClosedMessage = (label: string) => `Plans open ${label}. Set everything up for free until then.`;
