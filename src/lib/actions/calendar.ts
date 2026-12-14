"use server";

import { askForReview, notifyBooking } from "@/lib/notify";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { loadTeam, requireBusiness } from "@/lib/data";
import { findOrCreateClient } from "@/lib/booking";
import { dollarsToCents } from "@/lib/money";
import { fromHHMM, isDay, zonedToUtc } from "@/lib/time";
import { chargeNoShow, keepDeposit, refundDeposit } from "@/lib/payments";
import type { Appointment } from "@/lib/types";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A client's unfinished checkout that ran out still blocks its time in the database until it's
 * let go. The calendar already hides it, so free it before the pro books or moves into that time.
 */
async function releaseExpiredHolds(businessId: string) {
  const { error } = await createAdminClient().rpc("release_expired_holds", { bid: businessId });
  if (error) console.warn("release_expired_holds failed", error.message);
}

function back(form: FormData, extra: Record<string, string> = {}) {
  const p = new URLSearchParams();
  const day = String(form.get("return_day") ?? "");
  const view = String(form.get("return_view") ?? "");
  const who = String(form.get("return_who") ?? "");
  if (isDay(day)) p.set("day", day);
  if (view === "week") p.set("view", "week");
  if (/^(all|[0-9a-f-]{36})$/.test(who)) p.set("who", who);
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  const to = String(form.get("return_to") ?? "");
  const base = to.startsWith("/app") ? to : "/app";
  return `${base}${p.size ? (base.includes("?") ? "&" : "?") + p : ""}`;
}

const TAKEN = "That overlaps another booking (including your buffer). Pick another time.";

/** Who a new booking or block is for. Barbers can only add to their own calendar. */
async function targetStaff(form: FormData) {
  const s = await requireBusiness();
  const want = String(form.get("staff") ?? "");
  if (!s.isOwner || !want || want === s.me.id) return { ...s, staffId: s.me.id };
  const team = await loadTeam(s.supabase, s.business.id);
  return { ...s, staffId: team.some((t) => t.id === want) ? want : s.me.id };
}

export async function setStatusAction(form: FormData) {
  const { supabase, business } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!["booked", "done", "no_show", "cancelled"].includes(status)) redirect(back(form));
  const { data: before } = await supabase.from("appointments").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!before) redirect(back(form));
  const patch: Record<string, unknown> = { status };
  if (status === "done") patch.tip_cents = dollarsToCents(String(form.get("tip") ?? "0"));
  const { error } = await supabase.from("appointments").update(patch).eq("id", id).eq("business_id", business.id);
  let msg = "";
  if (!error) {
    const a = before as Appointment;
    // You cancelled it, so the client gets their deposit back.
    if (status === "cancelled" && a.deposit_status === "paid") {
      const r = await refundDeposit(a, business);
      msg = r.ok ? "Cancelled. The deposit was refunded." : "Cancelled, but the refund didn't go through. Refund it in Stripe.";
    }
    // Let the client know you cancelled.
    if (status === "cancelled" && a.status === "booked") await notifyBooking(a.id, "cancelled", { pro: false });
    // Finished visit: ask the client for a review (after the page responds, so marking done stays fast).
    if (status === "done" && a.status !== "done") after(() => askForReview(a.id));
    if (status === "no_show" && a.status !== "no_show") {
      if (business.auto_charge_no_show) msg = (await chargeNoShow(a, business)).message;
      else {
        await keepDeposit(a);
        msg = a.deposit_status === "paid" ? "Marked no-show. The deposit is kept." : "";
      }
    }
  }
  revalidatePath("/app", "layout");
  const extra: Record<string, string> = error ? { err: error.code === "23P01" ? TAKEN : "Couldn't update that booking." } : {};
  if (msg) Object.assign(extra, { appt: id, msg });
  redirect(back(form, extra));
}

export async function chargeNoShowAction(form: FormData) {
  const { supabase, business } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!a || a.status !== "no_show") redirect(back(form));
  const r = await chargeNoShow(a as Appointment, business);
  revalidatePath("/app", "layout");
  redirect(back(form, { appt: id, msg: r.message }));
}

export async function moveAppointmentAction(form: FormData) {
  const { supabase, business: b } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const day = String(form.get("day") ?? "");
  const minutes = fromHHMM(String(form.get("time") ?? ""));
  if (!isDay(day) || Number.isNaN(minutes)) redirect(back(form, { appt: id, err: "Pick a date and time." }));
  const { data: a } = await supabase.from("appointments").select("starts_at, ends_at").eq("id", id).eq("business_id", b.id).single();
  if (!a) redirect(back(form));
  const dur = Date.parse(a.ends_at) - Date.parse(a.starts_at);
  const start = zonedToUtc(day, minutes, b.timezone);
  await releaseExpiredHolds(b.id);
  const end = new Date(start.getTime() + dur);
  const { error } = await supabase
    .from("appointments")
    .update({ starts_at: start.toISOString(), ends_at: end.toISOString(), blocked_until: new Date(end.getTime() + b.buffer_minutes * 60e3).toISOString() })
    .eq("id", id);
  revalidatePath("/app", "layout");
  if (error) redirect(back(form, { appt: id, err: error.code === "23P01" ? TAKEN : "Couldn't move it." }));
  await notifyBooking(id, "moved", { pro: false });
  form.set("return_day", day);
  redirect(back(form));
}

export async function createAppointmentAction(form: FormData) {
  const { supabase, business: b, staffId } = await targetStaff(form);
  const day = String(form.get("day") ?? "");
  const time = String(form.get("time") ?? "");
  const minutes = fromHHMM(time);
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const phone = String(form.get("phone") ?? "").trim().slice(0, 30);
  const serviceId = String(form.get("service") ?? "");
  function retry(err: string): never {
    redirect(back(form, { new: time || "09:00", for: staffId, err, ...(isDay(day) ? { day } : {}), ...(name ? { name } : {}), ...(phone ? { phone } : {}) }));
  }
  if (!isDay(day) || Number.isNaN(minutes)) retry("Pick a date and time.");
  if (!name) retry("Add the client's name.");
  const { data: svc } = await supabase.from("services").select("*").eq("id", serviceId).eq("staff_id", staffId).maybeSingle();
  if (!svc) retry("Pick a service.");
  const client = await findOrCreateClient(supabase, b.id, name, phone, "");
  if (!client) retry("Couldn't save the client.");
  await releaseExpiredHolds(b.id);
  const start = zonedToUtc(day, minutes, b.timezone);
  const end = new Date(start.getTime() + svc.duration_min * 60e3);
  const { error } = await supabase.from("appointments").insert({
    business_id: b.id,
    staff_id: staffId,
    client_id: client.id,
    service_id: svc.id,
    service_name: svc.name,
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    blocked_until: new Date(end.getTime() + b.buffer_minutes * 60e3).toISOString(),
    price_cents: svc.price_cents,
    source: "pro",
  });
  if (error && client.created) await supabase.from("clients").delete().eq("id", client.id);
  revalidatePath("/app", "layout");
  if (error) retry(error.code === "23P01" ? TAKEN : "Couldn't book that.");
  form.set("return_day", day);
  redirect(back(form));
}

export async function createBlockAction(form: FormData) {
  const { supabase, business: b, staffId } = await targetStaff(form);
  const day = String(form.get("day") ?? "");
  const from = fromHHMM(String(form.get("from") ?? ""));
  const to = fromHHMM(String(form.get("to") ?? ""));
  const label = String(form.get("label") ?? "").trim().slice(0, 60) || "Blocked";
  if (!isDay(day) || Number.isNaN(from) || Number.isNaN(to) || to <= from) redirect(back(form, { block: "1", for: staffId, err: "The end time must be after the start time." }));
  const { error } = await supabase.from("time_blocks").insert({
    business_id: b.id,
    staff_id: staffId,
    starts_at: zonedToUtc(day, from, b.timezone).toISOString(),
    ends_at: zonedToUtc(day, to, b.timezone).toISOString(),
    label,
  });
  revalidatePath("/app", "layout");
  form.set("return_day", day);
  redirect(back(form, error ? { err: "Couldn't block that time." } : {}));
}

export async function deleteBlockAction(form: FormData) {
  const { supabase, business: b } = await requireBusiness();
  await supabase.from("time_blocks").delete().eq("id", String(form.get("id") ?? "")).eq("business_id", b.id);
  revalidatePath("/app", "layout");
  redirect(back(form));
}

export async function saveClientNotesAction(form: FormData) {
  const { supabase, business: b } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  await supabase
    .from("clients")
    .update({ notes: String(form.get("notes") ?? "").slice(0, 4000), name: String(form.get("name") ?? "").trim().slice(0, 80) || undefined, email: String(form.get("email") ?? "").trim().slice(0, 120) })
    .eq("id", id)
    .eq("business_id", b.id);
  revalidatePath(`/app/clients/${id}`);
  redirect(`/app/clients/${id}?saved=1`);
}
