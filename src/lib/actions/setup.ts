"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { setupSchema, type SetupInput } from "@/lib/setup-schema";
import { dollarsToCents } from "@/lib/money";
import { after } from "next/server";
import { siteUrl } from "@/lib/env";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { welcomeEmail } from "@/lib/welcome";
import { plansOpen, plansOpenLabel } from "@/lib/launch";
import { FOUNDER_OFFER_OPEN } from "@/lib/founders";
import { loadFounderStatus } from "@/lib/founders-server";

export type SaveResult = { ok: true; handle: string } | { ok: false; error: string };

/** Saves everything from the setup wizard (first time, or later edits). */
export async function saveSetup(input: SetupInput): Promise<SaveResult> {
  const { supabase, user, business, me } = await getSession();
  if (!supabase || !user) return { ok: false, error: "Your sign-in expired. Sign in again." };

  const parsed = setupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details" };
  const v = parsed.data;

  // Barbers on a team only change their own services and hours. The shop's details belong to the owner.
  if (me && me.role === "barber" && business) {
    const r = await saveServicesAndHours(supabase, business.id, me.id, v);
    if (!r.ok) return r;
    revalidatePath("/app", "layout");
    return { ok: true, handle: business.handle };
  }

  const row = {
    owner_id: user.id,
    pro_name: v.pro_name,
    business_name: v.business_name,
    handle: v.handle,
    city: v.city,
    phone: v.phone,
    timezone: v.timezone,
    buffer_minutes: v.buffer_minutes,
    deposit_type: v.deposit_type,
    deposit_value: v.deposit_type === "pct" ? Math.round(v.deposit_value) : dollarsToCents(v.deposit_value),
    cancel_window_hours: v.cancel_window_hours,
    card_on_file: v.card_on_file,
    no_show_pct: v.no_show_pct,
    auto_charge_no_show: v.auto_charge_no_show,
    onboarded_at: business?.onboarded_at ?? new Date().toISOString(),
  };

  const res = business
    ? await supabase.from("businesses").update(row).eq("id", business.id).select("id").single()
    : await supabase.from("businesses").insert(row).select("id").single();
  if (res.error) {
    if (res.error.code === "23505") return { ok: false, error: "That booking link is taken. Try another." };
    return { ok: false, error: "Couldn't save. " + res.error.message };
  }
  const bid = res.data.id as string;

  // The owner's own team row (made by the database when the shop was created).
  const db = createAdminClient();
  const { data: owner } = await db.from("staff").select("id").eq("business_id", bid).eq("role", "owner").maybeSingle();
  if (!owner) return { ok: false, error: "Couldn't find your team profile. Run the newest SQL update in Supabase, then try again." };
  await db.from("staff").update({ name: v.pro_name }).eq("id", owner.id);

  const r = await saveServicesAndHours(supabase, bid, owner.id as string, v);
  if (!r.ok) return r;
  // First time through: Isaiah's welcome email, sent after the page answers so setup never waits on it.
  if (!business?.onboarded_at && user.email && isEmailConfigured()) {
    const to = user.email;
    after(() => sendWelcome(to, bid, v.pro_name, v.business_name, v.handle));
  }
  revalidatePath("/app", "layout");
  return { ok: true, handle: v.handle };
}

type Db = NonNullable<Awaited<ReturnType<typeof getSession>>["supabase"]>;

async function saveServicesAndHours(supabase: Db, bid: string, sid: string, v: SetupInput): Promise<{ ok: true } | { ok: false; error: string }> {
  // Services: update the ones we know, add new ones, hide removed ones (history keeps their name).
  const { data: existing } = await supabase.from("services").select("id").eq("staff_id", sid);
  const keep = new Set<string>();
  for (const [i, s] of v.services.entries()) {
    const data = {
      business_id: bid,
      staff_id: sid,
      name: s.name,
      price_cents: dollarsToCents(s.price),
      duration_min: s.duration_min,
      rebook_weeks: s.rebook_weeks,
      pay_option: s.pay_option ?? "deposit",
      active: true,
      sort: i,
    };
    let error;
    if (s.id && existing?.some((e) => e.id === s.id)) {
      keep.add(s.id);
      ({ error } = await supabase.from("services").update(data).eq("id", s.id));
    } else {
      ({ error } = await supabase.from("services").insert(data));
    }
    if (error) return { ok: false, error: servicesError(error) };
  }
  const hide = (existing ?? []).map((e) => e.id as string).filter((id) => !keep.has(id));
  if (hide.length) await supabase.from("services").update({ active: false }).in("id", hide);

  // Hours: replace the whole week.
  await supabase.from("working_hours").delete().eq("staff_id", sid);
  const hours = Object.entries(v.hours)
    .filter(([, h]) => h)
    .map(([d, h]) => ({ business_id: bid, staff_id: sid, weekday: Number(d), open_min: h!.open, close_min: h!.close }));
  if (hours.length) {
    const { error } = await supabase.from("working_hours").insert(hours);
    if (error) return { ok: false, error: "Couldn't save hours. " + error.message };
  }
  return { ok: true };
}

/** Plain words for a failed service save. A missing pay_option column means the newest SQL update wasn't run yet. */
function servicesError(e: { code?: string; message: string }) {
  if (e.code === "42703" || e.code === "PGRST204" || /pay_option/.test(e.message))
    return "Couldn't save services: the database needs a quick update first. In Supabase, open SQL Editor, paste the newest file (pay at the shop) and click Run, then try again.";
  return "Couldn't save services. " + e.message;
}

/**
 * Sends the welcome email. Only runs when Resend is set up (RESEND_API_KEY + EMAIL_FROM).
 * WELCOME_FROM (like "Isaiah at SideKick <hello@yourdomain>") and WELCOME_REPLY_TO are optional.
 */
async function sendWelcome(to: string, bid: string, proName: string, businessName: string, handle: string) {
  try {
    const founders = FOUNDER_OFFER_OPEN ? await loadFounderStatus(bid) : null;
    const site = siteUrl();
    const email = welcomeEmail({
      to,
      proName,
      businessName,
      link: `${site}/${handle}`,
      appUrl: `${site}/app`,
      siteUrl: site,
      plansOpenOn: plansOpen() ? null : plansOpenLabel(),
      founderSpotsLeft: founders && !founders.kind ? founders.spotsLeft : null,
    });
    await sendEmail(email, { from: process.env.WELCOME_FROM || undefined, replyTo: process.env.WELCOME_REPLY_TO || undefined });
  } catch (e) {
    console.error("welcome email failed", e);
  }
}
