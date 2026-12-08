import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/env";
import { money } from "@/lib/money";
import { fmtDay, fmtTime, zonedParts } from "@/lib/time";
import { isPushConfigured, pushToUser } from "@/lib/push";
import { bookingPush } from "@/lib/push-core";
import { clientEmail, isEmailConfigured, proEmail, sendEmail, type BookingFacts, type EmailKind } from "@/lib/email";

/**
 * Emails the client (if they left an email) and their pro about a booking,
 * a move or a cancellation, and sends the pro a push alert in the iPhone app. Never throws.
 */
export async function notifyBooking(appointmentId: string, kind: EmailKind, opts: { client?: boolean; pro?: boolean } = {}) {
  const emailOn = isEmailConfigured();
  if (!emailOn && !isPushConfigured) return;
  try {
    const db = createAdminClient();
    const { data: a } = await db.from("appointments").select("*, clients(name, phone, email)").eq("id", appointmentId).maybeSingle();
    if (!a) return;
    const [{ data: b }, { data: s }] = await Promise.all([
      db.from("businesses").select("business_name, phone, city, timezone").eq("id", a.business_id).single(),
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
      note: a.client_note || undefined,
    };
    const jobs: Promise<unknown>[] = [];
    // Push alert to the pro's phone, unless the pro made this change themselves.
    if (opts.pro !== false && s.user_id) {
      jobs.push(pushToUser(s.user_id, bookingPush(kind, { client: facts.client, service: facts.service, when: facts.when, day: z.day, appointmentId: a.id })));
    }
    if (!emailOn) {
      await Promise.all(jobs);
      return;
    }
    let proTo = s.email as string;
    if (!proTo && s.user_id) proTo = (await db.auth.admin.getUserById(s.user_id)).data.user?.email ?? "";
    if (opts.client !== false && c.email) jobs.push(sendEmail(clientEmail(kind, c.email, facts), { replyTo: proTo || undefined }));
    if (opts.pro !== false && proTo) jobs.push(sendEmail(proEmail(kind, proTo, facts), { replyTo: c.email || undefined }));
    await Promise.all(jobs);
  } catch (e) {
    console.error("notify failed", e);
  }
}
