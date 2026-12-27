import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { planHasDms } from "@/lib/manychat";
import { fmtDay, fmtTime, zonedParts } from "@/lib/time";
import { clientEmail, isEmailConfigured, proEmail, reviewRequestEmail, sendEmail, type BookingFacts, type EmailKind } from "@/lib/email";
import { savedList, type PickedProduct } from "@/lib/extras";

/**
 * Emails the client (if they left an email) and their pro about a booking,
 * a move or a cancellation. Never throws.
 */
export async function notifyBooking(appointmentId: string, kind: EmailKind, opts: { client?: boolean; pro?: boolean } = {}) {
  if (!isEmailConfigured()) return;
  try {
    const db = createAdminClient();
    const { data: a } = await db.from("appointments").select("*, clients(name, phone, email)").eq("id", appointmentId).maybeSingle();
    if (!a) return;
    const [{ data: b }, { data: s }] = await Promise.all([
      db.from("businesses").select("business_name, phone, city, timezone, plan").eq("id", a.business_id).single(),
      db.from("staff").select("name, email, user_id").eq("id", a.staff_id).single(),
    ]);
    if (!b || !s) return;
    const c = (a.clients ?? {}) as { name?: string; phone?: string; email?: string };
    const z = zonedParts(new Date(a.starts_at), b.timezone);
    const site = siteUrl();
    const facts: BookingFacts = {
      shop: b.business_name,
      pro: s.name,
      client: c.name || "Client",
      clientPhone: c.phone || "",
      service: a.service_name,
      when: `${fmtDay(z.day)} at ${fmtTime(z.minutes)}`,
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
    const jobs: Promise<boolean>[] = [];
    if (opts.client !== false && c.email) jobs.push(sendEmail(clientEmail(kind, c.email, facts), { replyTo: proTo || undefined }));
    if (opts.pro !== false && proTo) jobs.push(sendEmail(proEmail(kind, proTo, facts), { replyTo: c.email || undefined }));
    await Promise.all(jobs);
  } catch (e) {
    console.error("notify failed", e);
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
