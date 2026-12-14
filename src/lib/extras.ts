// Booking page extras: service add-ons, a products shelf, and reviews from real clients.
// Pure helpers only (no database), so they're easy to test.

/** A small extra a client can tick while booking. Empty service_ids means every service. */
export type Addon = {
  id: string;
  business_id: string;
  staff_id: string;
  name: string;
  price_cents: number;
  extra_min: number;
  service_ids: string[];
  active: boolean;
  sort: number;
};

/** Something the pro sells in person. Clients can ask for it when they book and pay at the visit. */
export type Product = {
  id: string;
  business_id: string;
  staff_id: string;
  name: string;
  price_cents: number;
  description: string;
  photo_path: string | null;
  active: boolean;
  sort: number;
};

export type HideReason = "spam" | "abuse" | "off_topic" | "private_info";

export type Review = {
  id: string;
  business_id: string;
  staff_id: string;
  appointment_id: string;
  rating: number;
  body: string;
  author: string;
  service_name: string;
  visited_at: string | null;
  created_at: string;
  reply: string;
  reply_at: string | null;
  hidden_reason: HideReason | null;
  hidden_at: string | null;
};

/** What a booking saves about the extras, as they were at the time. */
export type PickedAddon = { id: string; name: string; price_cents: number; extra_min: number };
export type PickedProduct = { id: string; name: string; price_cents: number };

/**
 * The only reasons a pro can hide a review. Under the FTC's rule on consumer reviews, a business
 * can't hide reviews just because they're negative, so there's no "I don't like it" option.
 */
export const HIDE_REASONS: { value: HideReason; label: string }[] = [
  { value: "spam", label: "Spam or fake" },
  { value: "abuse", label: "Hateful, harassing or explicit" },
  { value: "off_topic", label: "Not about the service" },
  { value: "private_info", label: "Shares someone's private info" },
];

export const MAX_ADDONS = 20;
export const MAX_PRODUCTS = 24;
/** How long after a visit the client can still review it. */
export const REVIEW_DAYS = 60;
/** Reviews shown on the page before "Show more". */
export const REVIEWS_SHOWN = 4;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Add-on ids from a link or form: "a,b" or ["a", "b,c"]. Only well-formed ids, no repeats, at most 10. */
export function parseIds(v: string | string[] | undefined | null): string[] {
  const raw = (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => String(x).split(","));
  return [...new Set(raw.map((x) => x.trim().toLowerCase()).filter((x) => UUID.test(x)))].slice(0, 10);
}

/** The add-ons a client can pick for one service, in the pro's order. */
export function addonsFor(addons: Addon[] | undefined, serviceId: string): Addon[] {
  return (addons ?? []).filter((a) => a.active && (a.service_ids.length === 0 || a.service_ids.includes(serviceId)));
}

/** The picked add-ons that really belong to this service (anything else in the link is ignored). */
export function pickAddons(addons: Addon[] | undefined, serviceId: string, ids: string[]): PickedAddon[] {
  const ok = addonsFor(addons, serviceId);
  return ok.filter((a) => ids.includes(a.id)).map((a) => ({ id: a.id, name: a.name, price_cents: a.price_cents, extra_min: a.extra_min }));
}

/** The picked products the pro really sells. */
export function pickProducts(products: Product[] | undefined, ids: string[]): PickedProduct[] {
  return (products ?? []).filter((p) => p.active && ids.includes(p.id)).map((p) => ({ id: p.id, name: p.name, price_cents: p.price_cents }));
}

/** A service with its add-ons folded in: the name, price and time the booking uses. */
export function withAddons<S extends { name: string; price_cents: number; duration_min: number }>(svc: S, picked: PickedAddon[]): S {
  if (!picked.length) return svc;
  return {
    ...svc,
    name: `${svc.name} + ${picked.map((a) => a.name).join(" + ")}`.slice(0, 200),
    price_cents: svc.price_cents + picked.reduce((n, a) => n + a.price_cents, 0),
    duration_min: svc.duration_min + picked.reduce((n, a) => n + a.extra_min, 0),
  };
}

/** "&add=a,b" for links, or "" when nothing is picked. */
export function addTrail(ids: string[]) {
  return ids.length ? `&add=${ids.join(",")}` : "";
}

/** How a reviewer is named on the page: first name and last initial ("Marcus T."). */
export function reviewAuthor(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Client";
  const first = parts[0].slice(0, 24);
  const last = parts.length > 1 ? ` ${parts[parts.length - 1][0].toUpperCase()}.` : "";
  return first[0].toUpperCase() + first.slice(1) + last;
}

/** Average stars (one decimal) and count of the reviews shown. */
export function reviewStats(reviews: Pick<Review, "rating">[]) {
  if (!reviews.length) return { count: 0, avg: 0 };
  const avg = reviews.reduce((n, r) => n + r.rating, 0) / reviews.length;
  return { count: reviews.length, avg: Math.round(avg * 10) / 10 };
}

/** Whether a client can still review this visit. Only visits the pro marked done, within REVIEW_DAYS. */
export function canReview(appt: { status: string; starts_at: string }, now = Date.now()) {
  if (appt.status !== "done") return false;
  const age = now - Date.parse(appt.starts_at);
  return age >= 0 && age <= REVIEW_DAYS * 864e5;
}

/** "★★★★☆" for a rating. */
export function stars(rating: number) {
  const n = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

/** Reads add-ons or products saved on a booking (older bookings have none). */
export function savedList<T extends { name: string; price_cents: number }>(v: unknown): T[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x.name === "string" && Number.isFinite(x.price_cents)) as T[]) : [];
}
