// Done-for-you setup: a one-time service where SideKick sets up a pro's account for them.
// One place for the price and the wording, so the pricing page, Settings, checkout and Terms agree.
// No database or Stripe calls here, so it can be tested and used on any page.

import type { PlanId } from "@/lib/plans";

export const SETUP_SERVICE = {
  name: "Done-for-you setup",
  /** One-time price in dollars. */
  price: 79,
  /** Stripe lookup key for the one-time price (made automatically, like the plans). */
  lookupKey: "sidekick_setup_once",
  /** Business days, after we have the pro's info. A typical time, not a promise. */
  usualDays: 2,
  pitch: "Skip the setup. We'll get your account ready so you can get back to your clients.",
  why: "Loading services, photos, clients and Instagram DMs can eat up an evening. Hand it to us for one flat price and spend that time with clients instead.",
  includes: [
    "Your services, prices and hours loaded in",
    "Your booking page styled with your photos, logo and colors",
    "Your client list moved over from your old app or spreadsheet",
    "Instagram DM booking connected to your own ManyChat account (Pro and Shop plans; ManyChat is a separate subscription)",
    "A 15-minute walkthrough call so you know where everything is",
  ],
  manychatNote:
    "ManyChat is a separate subscription that you sign up for and pay ManyChat for yourself. It isn't included in the setup price or in your SideKick plan.",
} as const;

/** "Most setups are done within 2 business days after we get your info." */
export const SETUP_TIMING = `Most setups are done within ${SETUP_SERVICE.usualDays} business days after we get your info.`;

/** Elite already includes setup, so it isn't sold on top of Elite. */
export function setupIncluded(plan: PlanId) {
  return plan === "elite";
}

export type SetupStatus = "new" | "in_progress" | "done" | "refunded";
export const SETUP_STATUSES: SetupStatus[] = ["new", "in_progress", "done", "refunded"];
export const SETUP_STATUS_LABEL: Record<SetupStatus, string> = {
  new: "New",
  in_progress: "In progress",
  done: "Done",
  refunded: "Refunded",
};

export function cleanSetupStatus(v: unknown): SetupStatus {
  return SETUP_STATUSES.includes(v as SetupStatus) ? (v as SetupStatus) : "new";
}

/** What the pro tells us for their setup. Each field is optional free text. */
export const INTAKE_FIELDS = [
  { id: "services", label: "Services, prices and how long each takes", hint: "Paste your price list, or a link to it.", rows: 4 },
  { id: "hours", label: "Your hours", hint: "e.g. Tue–Sat 9–6, Sun by appointment", rows: 2 },
  { id: "look", label: "Your look", hint: "Colors, vibe, or a page you like. Send photos and your logo by Instagram DM.", rows: 2 },
  { id: "clients", label: "Where your clients are now", hint: "e.g. another booking app, a spreadsheet, your phone", rows: 2 },
  { id: "instagram", label: "Your Instagram handle", hint: "e.g. @yourshop", rows: 1 },
  { id: "call", label: "Best days and times for your walkthrough call", hint: "", rows: 2 },
] as const;

export type IntakeId = (typeof INTAKE_FIELDS)[number]["id"];
export type Intake = Partial<Record<IntakeId, string>>;

const MAX_FIELD = 2000;

/** Trims each answer and keeps only the known fields. Returns an error if nothing was filled in. */
export function cleanIntake(get: (id: string) => unknown): { intake: Intake } | { error: string } {
  const intake: Intake = {};
  for (const f of INTAKE_FIELDS) {
    const v = String(get(f.id) ?? "").replace(/\r\n/g, "\n").trim().slice(0, MAX_FIELD);
    if (v) intake[f.id] = v;
  }
  if (!Object.keys(intake).length) return { error: "Fill in at least one box, then send." };
  return { intake };
}
