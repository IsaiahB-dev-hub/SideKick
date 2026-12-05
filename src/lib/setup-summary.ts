import { money } from "./money";
import { DAY_SHORT, fmtShortTime } from "./time";
import type { Business, Service, WorkingHours } from "./types";

/** One-line summaries for the rows on the Setup tab. */

export function servicesSummary(services: Pick<Service, "price_cents">[]) {
  if (!services.length) return "No services yet. Add your first one.";
  const prices = services.map((s) => s.price_cents);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const count = `${services.length} service${services.length === 1 ? "" : "s"}`;
  return `${count} · ${lo === hi ? money(lo) : `${money(lo)} to ${money(hi)}`}`;
}

// Monday first, Sunday last, the way people read a week.
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function hoursSummary(hours: Pick<WorkingHours, "weekday" | "open_min" | "close_min">[]) {
  const byDay = new Map(hours.map((h) => [h.weekday, h]));
  // Runs of back-to-back days with the same hours, e.g. Tue to Sat 9 AM to 6 PM.
  const runs: { from: number; to: number; open: number; close: number }[] = [];
  for (const d of WEEK) {
    const h = byDay.get(d);
    const last = runs[runs.length - 1];
    if (!h) continue;
    if (last && WEEK.indexOf(last.to) === WEEK.indexOf(d) - 1 && last.open === h.open_min && last.close === h.close_min) last.to = d;
    else runs.push({ from: d, to: d, open: h.open_min, close: h.close_min });
  }
  if (!runs.length) return "Closed every day. Add your hours.";
  return runs
    .map((r) => `${r.from === r.to ? DAY_SHORT[r.from] : `${DAY_SHORT[r.from]} to ${DAY_SHORT[r.to]}`} ${fmtShortTime(r.open)} to ${fmtShortTime(r.close)}`)
    .join(" · ");
}

export function depositSummary(b: Pick<Business, "deposit_type" | "deposit_value" | "no_show_pct">) {
  const dep = b.deposit_value ? (b.deposit_type === "pct" ? `${b.deposit_value}%` : money(b.deposit_value)) : "";
  return [dep ? `${dep} deposit` : "No deposit", b.no_show_pct ? `${b.no_show_pct}% no-show fee` : "No no-show fee"].join(" · ");
}
