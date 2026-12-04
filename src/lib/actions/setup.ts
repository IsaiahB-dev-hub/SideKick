"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/data";
import { setupSchema, type SetupInput } from "@/lib/setup-schema";
import { dollarsToCents } from "@/lib/money";

export type SaveResult = { ok: true; handle: string } | { ok: false; error: string };

/** Saves everything from the setup wizard (first time, or later edits). */
export async function saveSetup(input: SetupInput): Promise<SaveResult> {
  const { supabase, user, business } = await getSession();
  if (!supabase || !user) return { ok: false, error: "Your sign-in expired. Sign in again." };

  const parsed = setupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details" };
  const v = parsed.data;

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

  // Services: update the ones we know, add new ones, hide removed ones (history keeps their name).
  const { data: existing } = await supabase.from("services").select("id").eq("business_id", bid);
  const keep = new Set<string>();
  for (const [i, s] of v.services.entries()) {
    const data = { business_id: bid, name: s.name, price_cents: dollarsToCents(s.price), duration_min: s.duration_min, rebook_weeks: s.rebook_weeks, active: true, sort: i };
    if (s.id && existing?.some((e) => e.id === s.id)) {
      keep.add(s.id);
      const { error } = await supabase.from("services").update(data).eq("id", s.id);
      if (error) return { ok: false, error: "Couldn't save services. " + error.message };
    } else {
      const { error } = await supabase.from("services").insert(data);
      if (error) return { ok: false, error: "Couldn't save services. " + error.message };
    }
  }
  const hide = (existing ?? []).map((e) => e.id as string).filter((id) => !keep.has(id));
  if (hide.length) await supabase.from("services").update({ active: false }).in("id", hide);

  // Hours: replace the whole week.
  await supabase.from("working_hours").delete().eq("business_id", bid);
  const hours = Object.entries(v.hours)
    .filter(([, h]) => h)
    .map(([d, h]) => ({ business_id: bid, weekday: Number(d), open_min: h!.open, close_min: h!.close }));
  if (hours.length) {
    const { error } = await supabase.from("working_hours").insert(hours);
    if (error) return { ok: false, error: "Couldn't save hours. " + error.message };
  }

  revalidatePath("/app", "layout");
  return { ok: true, handle: v.handle };
}
