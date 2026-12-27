import { money } from "./money";
export type Business = {
  id: string;
  owner_id: string;
  pro_name: string;
  business_name: string;
  handle: string;
  city: string;
  phone: string;
  timezone: string;
  buffer_minutes: number;
  deposit_type: "pct" | "flat";
  deposit_value: number;
  cancel_window_hours: number;
  card_on_file: boolean;
  no_show_pct: number;
  auto_charge_no_show: boolean;
  plan: "solo" | "pro" | "shop" | "elite";
  chairs: number;
  billing_period: "monthly" | "yearly";
  stripe_account_id: string | null;
  stripe_payments_status: "none" | "pending" | "active" | "restricted";
  stripe_subscription_id: string | null;
  subscription_status: string;
  onboarded_at: string | null;
  avatar_path?: string | null;
  payments_mode: "staff" | "shop";
};

/** A team member: the shop owner or a barber. */
export type Staff = {
  id: string;
  business_id: string;
  user_id: string | null;
  role: "owner" | "barber";
  name: string;
  slug: string;
  email: string;
  avatar_path: string | null;
  invite_token: string | null;
  joined_at: string | null;
  active: boolean;
  sort: number;
  stripe_account_id: string | null;
  stripe_payments_status: "none" | "pending" | "active" | "restricted";
  pay_model: "none" | "rent" | "commission";
  rent_cents: number;
  rent_period: "week" | "month";
  commission_pct: number;
  created_at: string;
  /** Booking page look (optional until the booking page SQL update is run). See lib/page-style.ts. */
  page_layout?: "signature" | "lookbook" | "website";
  page_theme?: "auto" | "light" | "dark";
  page_accent?: string;
  cover_path?: string | null;
  tagline?: string;
  bio?: string;
  location_note?: string;
  instagram?: string;
  tiktok?: string;
  website?: string;
  /** Website layout settings (page extras update). See lib/page-style.ts. */
  site_name?: string;
  site_sub?: string;
  site_font?: "thin" | "serif" | "bold";
  site_button?: "outline" | "solid" | "pill";
  site_hidden?: string[];
  facebook?: string;
  /** Show the reviews section on the booking page (page extras update). */
  show_reviews?: boolean;
  good_to_know?: string;
};

export type Service = {
  id: string;
  business_id: string;
  staff_id: string;
  name: string;
  price_cents: number;
  duration_min: number;
  rebook_weeks: number;
  active: boolean;
  sort: number;
  /**
   * How the client pays for this service. "deposit" follows the shop's deposit and card policy.
   * "shop" means nothing online: the booking confirms right away and the client pays in person.
   * (Older databases without the column read as undefined, which means "deposit".)
   */
  pay_option?: PayOption;
  /** Optional one-liner and menu heading on the booking page. */
  description?: string;
  category?: string;
};

export type PayOption = "deposit" | "shop";
export const PAY_OPTIONS: { value: PayOption; label: string }[] = [
  { value: "deposit", label: "Deposit to book" },
  { value: "shop", label: "Pay at the shop" },
];

export type WorkingHours = { business_id: string; staff_id: string; weekday: number; open_min: number; close_min: number };

export type TimeBlock = { id: string; business_id: string; staff_id: string; starts_at: string; ends_at: string; label: string };

export type Client = {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  phone_digits: string;
  email: string;
  notes: string;
  created_at: string;
  /** Asked not to get rebooking or opening texts. Missing before the nudges update. */
  no_nudges_at?: string | null;
};

export type AppointmentStatus = "pending" | "booked" | "done" | "no_show" | "cancelled";

export type Appointment = {
  id: string;
  business_id: string;
  staff_id: string;
  client_id: string;
  service_id: string | null;
  service_name: string;
  starts_at: string;
  ends_at: string;
  blocked_until: string;
  price_cents: number;
  deposit_cents: number;
  tip_cents: number;
  fee_cents: number;
  status: AppointmentStatus;
  source: "online" | "pro" | "instagram" | "facebook";
  client_note: string;
  manage_token: string;
  created_at: string;
  hold_expires_at: string | null;
  deposit_status: "none" | "pending" | "paid" | "refunded" | "kept";
  card_saved: boolean;
  no_show_charge_status: "none" | "charged" | "failed" | "not_needed";
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  stripe_customer_id: string | null;
  stripe_payment_method_id: string | null;
  stripe_account_id: string | null;
  /** ManyChat contact id when the booking came from a DM link. */
  manychat_subscriber_id?: string | null;
  /** Add-ons and products picked when booking (see lib/extras.ts). Missing before the page extras update. */
  addons?: unknown;
  products?: unknown;
};

export type DayHours = { open: number; close: number } | null;
export type HoursMap = Record<number, DayHours>;

export function hoursMap(rows: Pick<WorkingHours, "weekday" | "open_min" | "close_min">[]): HoursMap {
  const m: HoursMap = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null, 6: null };
  for (const r of rows) m[r.weekday] = { open: r.open_min, close: r.close_min };
  return m;
}

export function policyText(b: Pick<Business, "deposit_type" | "deposit_value" | "cancel_window_hours" | "no_show_pct">) {
  const dep = b.deposit_value ? (b.deposit_type === "pct" ? `${b.deposit_value}%` : money(b.deposit_value)) : "";
  const parts = [
    dep ? `A ${dep} deposit holds your spot and comes off your total.` : "No deposit needed.",
    `Free to cancel or reschedule up to ${b.cancel_window_hours} hours before.`,
  ];
  if (b.no_show_pct) parts.push(`No-shows are charged ${b.no_show_pct}% of the service${dep ? ", and the deposit counts toward it" : ""}.`);
  return parts.join(" ");
}
