import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { planHasDms } from "@/lib/manychat";
import { fmtDay, fmtTime, zonedParts } from "@/lib/time";
import { clientEmail, deliverEmail, isEmailConfigured, proEmail, reminderEmail, reviewRequestEmail, sendEmail, type BookingFacts, type EmailKind, type SendResult } from "@/lib/email";
import { savedList, type PickedProduct } from "@/lib/extras";
import { reminderDueAt } from "@/lib/reminders";

/** "Fri, Dec 12 at 2:30 PM", on the shop's clock. */
function whenText(ms: number, tz: string) {
  const z = zonedParts(new Date(ms), tz);
  return `${fmtDay(z.day)} at ${fmtTime(z.minutes)}`;
}

/** Everything a booking email needs, or null if the booking is gone. */
async function loadBooking(db: SupabaseClient, appointmentId: string) {
  const { data: a } = await db.from("appointments").select("*, clients(name, phone, email)").eq("id", appointmentId).maybeSingle();
  if (!a) return null;
  const [{ data: b }, { data: s }] = await Promise.all([
    db.from("businesses").select("business_name, phone, city, timezone, plan, cancel_window_hours").eq("id", a.business_id).single(),
    db.from("staff").select("name, email, user_id").eq("id", a.staff_id).single(),
  ]);
  if (!b || !s) return null;
  const c = (a.clients ?? {}) as { name?: string; phone?: string; email?: string };
  const z = zonedParts(new Date(a.starts_at), b.timezone);
  const site = siteUrl();
  const facts: BookingFacts = {
    shop: b.business_name,
    pro: s.name,
    client: c.name || "Client",
    clientPhone: c.phone || "",
    service: a.service_name,
    when: whenText(Date.parse(a.starts_at), b.timezone),
    price: money(a.price_cents),
    deposit: a.deposit_status === "paid" && a.deposit_cents ? money(a.deposit_cents) : undefined,
    payAtShop: a.deposit_status === "none" && !a.card_saved,
    shopPhone: b.phone || undefined,
    city: b.city || undefined,
    manageUrl: `${site}/b/${a.manage_token}`,
    calendarUrl: `${site}/b/${a.manage_token}/calendar`,
    appUrl: `${site}/app`,
    fillUrl: planHasDms(b.plan) && Date.parse(a.starts_at) > Date.now() ? `${site}/app/grow/gaps?day=${z.day}&t=${z.minutes}` : undefined,
    note: a.client_note || undefined,
    products: savedList<PickedProduct>(a.products).map((p) => `${p.name} (${money(p.price_cents)})`).join(", ") || undefined,
  };
  let proTo = s.email as string;
  if (!proTo && s.user_id) proTo = (await db.auth.admin.getUserById(s.user_id)).data.user?.email ?? "";
  return { a, b, facts, clientTo: c.email ?? "", proTo };
}

/**
 * Emails the client (if they left an email) and their pro about a booking,
 * a move or a cancellation. Never throws.
 */
export async function notifyBooking(appointmentId: string, kind: EmailKind, opts: { client?: boolean; pro?: boolean } = {}) {
  if (!isEmailConfigured()) return;
  try {
    const db = createAdminClient();
    const r = await loadBooking(db, appointmentId);
    if (!r) return;
    const { a, b, facts, clientTo, proTo } = r;
    const [clientSent] = await Promise.all([
      opts.client !== false && clientTo ? sendEmail(clientEmail(kind, clientTo, facts), { replyTo: proTo || undefined }) : false,
      opts.pro !== false && proTo ? sendEmail(proEmail(kind, proTo, facts), { replyTo: clientTo || undefined }) : false,
    ]);
    // Booked or moved so late that the reminder is already due: this email covers it, don't send
    // another right behind it. (Does nothing until the reminders SQL update is run.)
    if (clientSent && kind !== "cancelled" && Date.now() >= reminderDueAt(a.starts_at, b.cancel_window_hours, b.timezone))
      await db.rpc("claim_reminder", { aid: a.id, start_time: a.starts_at });
  } catch (e) {
    console.error("notify failed", e);
  }
}

/** Emails the client a reminder. The caller has already checked it's due and claimed it. Never throws. */
export async function sendReminder(db: SupabaseClient, appointmentId: string, startsAt: string): Promise<SendResult> {
  try {
    const r = await loadBooking(db, appointmentId);
    if (!r) return "retry";
    const { a, b, facts, clientTo, proTo } = r;
    // Cancelled or moved in the last second.
    if (a.status !== "booked" || a.starts_at !== startsAt) return "rejected";
    const cutoff = Date.parse(a.starts_at) - b.cancel_window_hours * 3600e3;
    const freeUntil = b.cancel_window_hours > 0 && cutoff > Date.now() ? whenText(cutoff, b.timezone) : undefined;
    return await deliverEmail(reminderEmail(clientTo, { ...facts, freeUntil }), {
      replyTo: proTo || undefined,
      idempotencyKey: `reminder-${a.id}-${Date.parse(a.starts_at)}`,
    });
  } catch (e) {
    console.error("reminder failed", e);
    return "retry";
  }
}

/**
 * Asks the client for a review once their visit is marked done (if they left an email and the
 * pro shows reviews). Every finished visit gets the same ask. Never throws.
 */
export async function askForReview(appointmentId: string) {
  if (!isEmailConfigured()) return;
  try {
    const db = createAdminClient();
    const { data: a } = await db.from("appointments").select("*, clients(name, email)").eq("id", appointmentId).maybeSingle();
    const c = (a?.clients ?? {}) as { name?: string; email?: string };
    if (!a || a.status !== "done" || !c.email) return;
    const [{ data: b }, { data: s }, { count }] = await Promise.all([
      db.from("businesses").select("business_name").eq("id", a.business_id).single(),
      db.from("staff").select("*").eq("id", a.staff_id).single(),
      db.from("reviews").select("id", { count: "exact", head: true }).eq("appointment_id", a.id),
    ]);
    // No reviews table yet (SQL update not run), reviews turned off, or already reviewed: don't ask.
    if (!b || !s || s.show_reviews !== true || count !== 0) return;
    await sendEmail(
      reviewRequestEmail(c.email, { client: c.name || "there", pro: s.name, shop: b.business_name, service: a.service_name, reviewUrl: `${siteUrl()}/b/${a.manage_token}/review` }),
    );
  } catch (e) {
    console.error("review ask failed", e);
  }
}
