import { stripeReason } from "@/lib/stripe";
import { MAX_PHOTOS, type Photo } from "@/lib/photos";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { clipToDay, openSlots, type Interval } from "@/lib/availability";
import { addDays, zonedParts, zonedToUtc } from "@/lib/time";

import { digitsOnly } from "@/lib/text";
import { hoursMap, type Appointment, type Business, type HoursMap, type Service, type Staff } from "@/lib/types";
import { HOLD_MINUTES, keepDeposit, payeeFor, paymentPlan, refundDeposit, releaseHold, startCheckout } from "@/lib/payments";
import { siteUrl } from "@/lib/env";
import { after } from "next/server";
import { tagBookedInManyChat } from "@/lib/manychat-server";
import { bookableTeamSize, canTakeBookings } from "@/lib/access";
import { notifyBooking } from "@/lib/notify";
import { pickAddons, pickProducts, withAddons, type Addon, type Product, type Review } from "@/lib/extras";

/** How far ahead clients can book, and how soon. */
export const BOOKING_DAYS = 21;
export const LEAD_MINUTES = 30;

/** One barber's booking page: their shop, their services, hours and photos. */
export type PublicBusiness = {
  business: Business;
  staff: Staff;
  team: Staff[];
  services: Service[];
  hours: HoursMap;
  photos?: Photo[];
  /** Page extras. Optional: empty until the page extras SQL update is run. */
  addons?: Addon[];
  products?: Product[];
  /** Reviews shown on the page (newest first): not hidden, and only if the pro shows reviews. */
  reviews?: Review[];
};

/** A shop and the barbers clients can book with (active, with at least one service). Owner first. */
export async function loadPublicShop(handle: string, db: SupabaseClient = createAdminClient()) {
  const { data: business } = await db.from("businesses").select("*").eq("handle", handle.toLowerCase()).not("onboarded_at", "is", null).maybeSingle();
  if (!business) return null;
  const [{ data: staff }, { data: svc }] = await Promise.all([
    db.from("staff").select("*").eq("business_id", business.id).eq("active", true).order("sort").order("created_at"),
    db.from("services").select("staff_id").eq("business_id", business.id).eq("active", true),
  ]);
  const withServices = new Set((svc ?? []).map((r) => r.staff_id as string));
  const team = ((staff ?? []) as Staff[])
    .filter((t) => t.role === "owner" || withServices.has(t.id))
    .sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : 0))
    // Only as many people as the plan pays for (owner first, then in team order).
    .slice(0, bookableTeamSize(business as Business));
  return { business: business as Business, team };
}

/**
 * One barber's booking data. Without a slug this is the shop's owner, which is
 * what a solo pro's link has always shown.
 */
export async function loadPublicBusiness(handle: string, slug?: string | null, db: SupabaseClient = createAdminClient()): Promise<PublicBusiness | null> {
  const shop = await loadPublicShop(handle, db);
  if (!shop) return null;
  const staff = slug ? shop.team.find((t) => t.slug === slug.toLowerCase()) : shop.team.find((t) => t.role === "owner");
  if (!staff) return null;
  const showReviews = staff.show_reviews !== false;
  const [{ data: services }, { data: hours }, { data: photos }, { data: addons }, { data: products }, { data: reviews }] = await Promise.all([
    db.from("services").select("*").eq("staff_id", staff.id).eq("active", true).order("sort"),
    db.from("working_hours").select("weekday, open_min, close_min").eq("staff_id", staff.id),
    // Photos are optional: if the photos update isn't installed yet this just comes back empty.
    db.from("photos").select("*").eq("staff_id", staff.id).order("sort").order("created_at", { ascending: false }).limit(MAX_PHOTOS),
    // Extras are optional too: before the page extras update these come back empty.
    db.from("addons").select("*").eq("staff_id", staff.id).eq("active", true).order("sort").order("created_at"),
    db.from("products").select("*").eq("staff_id", staff.id).eq("active", true).order("sort").order("created_at"),
    showReviews
      ? db.from("reviews").select("*").eq("staff_id", staff.id).is("hidden_at", null).order("created_at", { ascending: false }).limit(100)
      : Promise.resolve({ data: [] }),
  ]);
  return {
    business: shop.business,
    staff,
    team: shop.team,
    services: (services ?? []) as Service[],
    hours: hoursMap(hours ?? []),
    photos: (photos ?? []) as Photo[],
    addons: (addons ?? []) as Addon[],
    products: (products ?? []) as Product[],
    reviews: (reviews ?? []) as Review[],
  };
}

/** Where a barber's booking page lives: the shop link for a solo owner, otherwise /shop/barber. */
export function bookingPath(pb: Pick<PublicBusiness, "business" | "staff" | "team">) {
  return pb.staff.role === "owner" && pb.team.length <= 1 ? `/${pb.business.handle}` : `/${pb.business.handle}/${pb.staff.slug}`;
}

type Busy = { appts: { s: number; e: number }[]; blocks: { s: number; e: number }[] };

async function loadBusy(db: SupabaseClient, staffId: string, fromMs: number, toMs: number, excludeId?: string): Promise<Busy> {
  const from = new Date(fromMs).toISOString();
  const to = new Date(toMs).toISOString();
  let q = db
    .from("appointments")
    .select("id, starts_at, blocked_until, status, hold_expires_at")
    .eq("staff_id", staffId)
    .in("status", ["pending", "booked", "done"])
    .lt("starts_at", to)
    .gt("blocked_until", from);
  if (excludeId) q = q.neq("id", excludeId);
  const [{ data: appts }, { data: blocks }] = await Promise.all([
    q,
    db.from("time_blocks").select("starts_at, ends_at").eq("staff_id", staffId).lt("starts_at", to).gt("ends_at", from),
  ]);
  return {
    appts: (appts ?? [])
      // A checkout that was never finished stops holding its time.
      .filter((a) => a.status !== "pending" || !a.hold_expires_at || Date.parse(a.hold_expires_at) > Date.now())
      .map((a) => ({ s: Date.parse(a.starts_at), e: Date.parse(a.blocked_until) })),
    blocks: (blocks ?? []).map((b) => ({ s: Date.parse(b.starts_at), e: Date.parse(b.ends_at) })),
  };
}

function dayInput(b: Business, hours: HoursMap, durationMin: number, day: string, busy: Busy, now: Date) {
  const tz = b.timezone;
  const start = zonedToUtc(day, 0, tz).getTime();
  const end = zonedToUtc(addDays(day, 1), 0, tz).getTime();
  const clip = (xs: { s: number; e: number }[]) => xs.map((x) => clipToDay(x.s, x.e, start, end)).filter(Boolean) as Interval[];
  const nowZ = zonedParts(now, tz);
  const weekday = zonedParts(new Date(start + 12 * 3600e3), tz).weekday;
  return {
    hours: hours[weekday] ?? null,
    durationMin,
    bufferMin: b.buffer_minutes,
    appointments: clip(busy.appts),
    blocks: clip(busy.blocks),
    nowMinutes: day === nowZ.day ? nowZ.minutes : undefined,
    leadMinutes: LEAD_MINUTES,
  };
}

/** Open start times (minutes after local midnight) for each of the next BOOKING_DAYS days. */
export async function availability(pb: PublicBusiness, durationMin: number, opts: { excludeId?: string; now?: Date } = {}) {
  const db = createAdminClient();
  const now = opts.now ?? new Date();
  const tz = pb.business.timezone;
  const today = zonedParts(now, tz).day;
  const days = Array.from({ length: BOOKING_DAYS }, (_, i) => addDays(today, i));
  const busy = await loadBusy(db, pb.staff.id, zonedToUtc(today, 0, tz).getTime(), zonedToUtc(addDays(today, BOOKING_DAYS), 0, tz).getTime(), opts.excludeId);
  const out: Record<string, number[]> = {};
  for (const d of days) out[d] = openSlots(dayInput(pb.business, pb.hours, durationMin, d, busy, now));
  return { today, days, slots: out };
}

/**
 * For DM replies: each service's next open time, and the open times on the first day with
 * any for the first service. Loads the calendar once for all services.
 */
export async function nextOpenings(pb: PublicBusiness, opts: { now?: Date; db?: SupabaseClient } = {}) {
  const db = opts.db ?? createAdminClient();
  const now = opts.now ?? new Date();
  const tz = pb.business.timezone;
  const today = zonedParts(now, tz).day;
  const days = Array.from({ length: BOOKING_DAYS }, (_, i) => addDays(today, i));
  const busy = await loadBusy(db, pb.staff.id, zonedToUtc(today, 0, tz).getTime(), zonedToUtc(addDays(today, BOOKING_DAYS), 0, tz).getTime());
  const firstFree = (durationMin: number) => {
    for (const d of days) {
      const slots = openSlots(dayInput(pb.business, pb.hours, durationMin, d, busy, now));
      if (slots.length) return { day: d, slots };
    }
    return null;
  };
  const next = new Map<string, { day: string; minutes: number } | null>();
  let soon: { day: string; times: number[] } | null = null;
  pb.services.forEach((s, i) => {
    const f = firstFree(s.duration_min);
    next.set(s.id, f ? { day: f.day, minutes: f.slots[0] } : null);
    if (i === 0 && f) soon = { day: f.day, times: f.slots };
  });
  return { today, next, soon: soon as { day: string; times: number[] } | null };
}

async function slotIsOpen(pb: PublicBusiness, durationMin: number, day: string, minutes: number, excludeId?: string) {
  const db = createAdminClient();
  const tz = pb.business.timezone;
  const now = new Date();
  const today = zonedParts(now, tz).day;
  if (day < today || day >= addDays(today, BOOKING_DAYS)) return false;
  const busy = await loadBusy(db, pb.staff.id, zonedToUtc(day, 0, tz).getTime(), zonedToUtc(addDays(day, 1), 0, tz).getTime(), excludeId);
  return openSlots(dayInput(pb.business, pb.hours, durationMin, day, busy, now)).includes(minutes);
}

export type BookResult = { ok: true; token: string; checkoutUrl?: string } | { ok: false; error: string; taken?: boolean };

const TAKEN = "Someone just took that time. Pick another.";

export async function bookOnline(input: {
  handle: string;
  slug?: string | null;
  serviceId: string;
  day: string;
  minutes: number;
  name: string;
  phone: string;
  email: string;
  note: string;
  source?: "online" | "instagram" | "facebook";
  /** ManyChat contact id, for DM bookings: we tag them in the pro's ManyChat once booked. */
  manychatId?: string | null;
  /** The client ticked the optional "text me about this appointment" box. */
  smsOptIn?: boolean;
  /** Add-ons picked for the service, and products to pick up at the visit. */
  addonIds?: string[];
  productIds?: string[];
}): Promise<BookResult> {
  const pb = await loadPublicBusiness(input.handle, input.slug);
  if (!pb) return { ok: false, error: "This booking page doesn't exist anymore." };
  if (!canTakeBookings(pb.business)) return { ok: false, error: "This shop isn't taking online bookings yet." };
  const base = pb.services.find((s) => s.id === input.serviceId);
  if (!base) return { ok: false, error: "That service isn't offered anymore." };
  // Add-ons add time and price; the booking and any deposit use the total.
  const addons = pickAddons(pb.addons, base.id, input.addonIds ?? []);
  const products = pickProducts(pb.products, input.productIds ?? []);
  const svc = withAddons(base, addons);
  if (!(await slotIsOpen(pb, svc.duration_min, input.day, input.minutes))) return { ok: false, error: TAKEN, taken: true };

  const db = createAdminClient();
  const b = pb.business;
  await db.rpc("release_expired_holds", { bid: b.id });
  const limited = await overLimit(db, b.id, pb.staff.id, input.phone);
  if (limited) return { ok: false, error: limited };
  const payee = payeeFor(b, pb.staff);
  const pay = paymentPlan(b, svc, payee);
  const client = await findOrCreateClient(db, b.id, input.name, input.phone, input.email, input.note);
  // Proof of text consent (for reminders, when they launch). Best effort: works before the SQL update is run.
  if (client && input.smsOptIn) {
    const { error: smsErr } = await db.from("clients").update({ sms_opt_in_at: new Date().toISOString(), sms_opt_out_at: null }).eq("id", client.id);
    if (smsErr) console.warn("sms opt-in not saved (run supabase-update-12):", smsErr.message);
  }
  if (!client) return { ok: false, error: "Couldn't save your details. Try again." };

  const startsAt = zonedToUtc(input.day, input.minutes, b.timezone);
  const endsAt = new Date(startsAt.getTime() + svc.duration_min * 60e3);
  const blockedUntil = new Date(endsAt.getTime() + b.buffer_minutes * 60e3);
  const { data, error } = await db
    .from("appointments")
    .insert({
      business_id: b.id,
      staff_id: pb.staff.id,
      client_id: client.id,
      service_id: svc.id,
      service_name: svc.name,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      blocked_until: blockedUntil.toISOString(),
      price_cents: svc.price_cents,
      deposit_cents: pay.depositCents,
      deposit_status: pay.mode === "payment" ? "pending" : "none",
      // With a deposit or saved card, the time is held until checkout finishes.
      status: pay.mode ? "pending" : "booked",
      hold_expires_at: pay.mode ? new Date(Date.now() + HOLD_MINUTES * 60e3).toISOString() : null,
      source: input.source ?? "online",
      client_note: input.note.slice(0, 500),
      ...(input.manychatId ? { manychat_subscriber_id: input.manychatId } : {}),
      // Only sent when picked, so booking keeps working before the page extras SQL update.
      ...(addons.length ? { addons } : {}),
      ...(products.length ? { products } : {}),
    })
    .select("id, manage_token")
    .single();
  if (error) {
    if (client.created) await db.from("clients").delete().eq("id", client.id);
    if (error.code === "23P01") return { ok: false, error: TAKEN, taken: true };
    return { ok: false, error: "Couldn't book that. Try again." };
  }
  if (pay.mode) {
    try {
      const checkoutUrl = await startCheckout({
        business: b,
        payee,
        service: svc,
        appointment: { id: data.id, manage_token: data.manage_token },
        plan: pay,
        client: { name: input.name, phone: input.phone, email: input.email },
        siteUrl: siteUrl(),
      });
      return { ok: true, token: data.manage_token as string, checkoutUrl };
    } catch (e) {
      console.error("checkout failed", e);
      await db.from("appointments").delete().eq("id", data.id);
      const why = stripeReason(e);
      return { ok: false, error: `Card payments aren't working right now. Try again in a minute, or contact the shop.${why ? ` (Stripe said: ${why})` : ""}` };
    }
  }
  if (input.manychatId) after(() => tagBookedInManyChat({ staff_id: pb.staff.id, manychat_subscriber_id: input.manychatId }));
  await notifyBooking(data.id, "booked");
  return { ok: true, token: data.manage_token as string };
}

/** Stops one person (or a bot) from filling a calendar with fake bookings. */
export const MAX_UPCOMING_PER_PHONE = 3;
export const MAX_ONLINE_PER_HOUR = 15;

async function overLimit(db: SupabaseClient, businessId: string, staffId: string, phone: string): Promise<string | null> {
  const nowIso = new Date().toISOString();
  const digits = digitsOnly(phone);
  if (digits) {
    const { data: c } = await db.from("clients").select("id").eq("business_id", businessId).eq("phone_digits", digits).maybeSingle();
    if (c) {
      const { count } = await db
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("client_id", c.id)
        .in("status", ["pending", "booked"])
        .gt("starts_at", nowIso);
      if ((count ?? 0) >= MAX_UPCOMING_PER_PHONE)
        return `You already have ${MAX_UPCOMING_PER_PHONE} upcoming bookings here. Use the link in your confirmation to change one, or contact the shop.`;
    }
  }
  const { count } = await db
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("staff_id", staffId)
    .neq("source", "pro")
    .gt("created_at", new Date(Date.now() - 3600e3).toISOString());
  if ((count ?? 0) >= MAX_ONLINE_PER_HOUR) return "Lots of people are booking right now. Try again in a little while, or contact the shop.";
  return null;
}

export async function findOrCreateClient(db: SupabaseClient, businessId: string, name: string, phone: string, email: string, note = "") {
  const digits = digitsOnly(phone);
  if (digits) {
    const { data: found } = await db.from("clients").select("id, email").eq("business_id", businessId).eq("phone_digits", digits).maybeSingle();
    if (found) {
      if (email && !found.email) await db.from("clients").update({ email }).eq("id", found.id);
      return { id: found.id as string, created: false };
    }
  }
  const { data, error } = await db
    .from("clients")
    .insert({ business_id: businessId, name: name.trim(), phone: phone.trim(), phone_digits: digits, email: email.trim(), notes: note.trim() })
    .select("id")
    .single();
  if (error) {
    // Two bookings racing with the same phone: use the one that won.
    if (error.code === "23505" && digits) {
      const { data: again } = await db.from("clients").select("id").eq("business_id", businessId).eq("phone_digits", digits).maybeSingle();
      return again ? { id: again.id as string, created: false } : null;
    }
    return null;
  }
  return { id: data.id as string, created: true };
}

export async function loadByToken(token: string) {
  if (!/^[a-f0-9]{32,80}$/.test(token)) return null;
  const db = createAdminClient();
  const { data: appt } = await db.from("appointments").select("*, clients(name, phone, email)").eq("manage_token", token).maybeSingle();
  if (!appt) return null;
  const [{ data: business }, { data: staff }] = await Promise.all([
    db.from("businesses").select("*").eq("id", appt.business_id).maybeSingle(),
    db.from("staff").select("*").eq("id", appt.staff_id).maybeSingle(),
  ]);
  if (!business || !staff) return null;
  const pb = await loadPublicBusiness(business.handle, staff.slug, db);
  if (pb) return { appt, pb, canMove: true };
  // The pro can't be booked online right now (taken off the team, the shop's plan ended, no
  // services left). The client's link must still work: they can see and cancel, not move it.
  const [shop, { data: hours }] = await Promise.all([
    loadPublicShop(business.handle, db),
    db.from("working_hours").select("weekday, open_min, close_min").eq("staff_id", staff.id),
  ]);
  const fallback: PublicBusiness = { business: business as Business, staff: staff as Staff, team: shop?.team ?? [], services: [], hours: hoursMap(hours ?? []) };
  return { appt, pb: fallback, canMove: false };
}

/** Hours until the appointment starts. */
export function hoursUntil(startsAt: string, now = Date.now()) {
  return (Date.parse(startsAt) - now) / 3600e3;
}

export async function cancelByToken(token: string): Promise<{ ok: boolean; error?: string; depositKept?: boolean; refunded?: boolean }> {
  const r = await loadByToken(token);
  if (r?.appt.status === "pending") {
    await releaseHold(r.appt.id);
    return { ok: true };
  }
  if (!r || r.appt.status !== "booked") return { ok: false, error: "This booking can't be changed anymore." };
  if (hoursUntil(r.appt.starts_at) < 0) return { ok: false, error: "This appointment has already started." };
  const db = createAdminClient();
  const { error } = await db.from("appointments").update({ status: "cancelled" }).eq("id", r.appt.id).eq("status", "booked");
  if (error) return { ok: false, error: "Couldn't cancel. Try again." };
  await notifyBooking(r.appt.id, "cancelled");
  const appt = r.appt as Appointment;
  if (appt.deposit_status !== "paid") return { ok: true };
  // Outside the free-cancel window the deposit comes back. Inside it, the shop keeps it.
  if (hoursUntil(appt.starts_at) >= r.pb.business.cancel_window_hours) {
    await refundDeposit(appt, r.pb.business);
    return { ok: true, refunded: true };
  }
  await keepDeposit(appt);
  return { ok: true, depositKept: true };
}

export async function rescheduleByToken(token: string, day: string, minutes: number): Promise<{ ok: boolean; error?: string }> {
  const r = await loadByToken(token);
  if (!r || r.appt.status !== "booked") return { ok: false, error: "This booking can't be changed anymore." };
  const { appt, pb } = r;
  if (!r.canMove) return { ok: false, error: "This booking can't be moved online. Contact the shop to change it." };
  if (hoursUntil(appt.starts_at) < pb.business.cancel_window_hours)
    return { ok: false, error: `It's inside the ${pb.business.cancel_window_hours}-hour window, so contact the shop to move it.` };
  const dur = Math.round((Date.parse(appt.ends_at) - Date.parse(appt.starts_at)) / 60e3);
  if (!(await slotIsOpen(pb, dur, day, minutes, appt.id))) return { ok: false, error: TAKEN };
  const startsAt = zonedToUtc(day, minutes, pb.business.timezone);
  const endsAt = new Date(startsAt.getTime() + dur * 60e3);
  const db = createAdminClient();
  // An unfinished checkout that ran out still blocks the time in the database until it's let go.
  await db.rpc("release_expired_holds", { bid: pb.business.id });
  const { error } = await db
    .from("appointments")
    .update({
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      blocked_until: new Date(endsAt.getTime() + pb.business.buffer_minutes * 60e3).toISOString(),
    })
    .eq("id", appt.id)
    .eq("status", "booked");
  if (error) return { ok: false, error: error.code === "23P01" ? TAKEN : "Couldn't move it. Try again." };
  await notifyBooking(appt.id, "moved");
  return { ok: true };
}

