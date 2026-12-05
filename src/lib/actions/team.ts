"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession, loadTeam, requireOwner } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripeReason, syncChairs } from "@/lib/stripe";
import { dollarsToCents } from "@/lib/money";
import type { Staff } from "@/lib/types";

const MAX_TEAM = 50;

function back(extra: Record<string, string> = {}): never {
  const p = new URLSearchParams(extra);
  redirect(`/app/team${p.size ? "?" + p : ""}`);
}

function slugBase(name: string) {
  const s = name.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 26);
  return s || "barber";
}

const token = () => randomBytes(24).toString("hex");

/** Adds a barber to the team and makes their join link. Starts them with the owner's services and hours. */
export async function inviteAction(form: FormData) {
  const { supabase, business: b, me } = await requireOwner();
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().slice(0, 120);
  if (name.length < 2) back({ err: "Add their name." });
  if (email && !/^\S+@\S+\.\S+$/.test(email)) back({ err: "That email doesn't look right." });
  const subscribed = ["active", "trialing", "past_due"].includes(b.subscription_status);
  if (b.plan !== "shop" || !subscribed) back({ err: "Adding team members is part of the Shop plan. Start the Shop plan under Setup, then come back." });

  const team = await loadTeam(supabase, b.id);
  if (team.length >= MAX_TEAM) back({ err: `A shop can have up to ${MAX_TEAM} people for now. Contact us for more.` });
  const extraChair = team.length + 1 > Math.max(2, b.chairs);
  if (extraChair && form.get("ok_chair") !== "1") back({ err: "Tick the box to add a chair to your plan.", name, email });

  const db = createAdminClient();
  const { data: all } = await db.from("staff").select("slug").eq("business_id", b.id);
  const taken = new Set((all ?? []).map((r) => r.slug as string));
  const base = slugBase(name);
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;

  const { data: st, error } = await db
    .from("staff")
    .insert({ business_id: b.id, role: "barber", name, slug, email, invite_token: token(), sort: team.length })
    .select("*")
    .single();
  if (error || !st) back({ err: `Couldn't add them (${error?.message ?? "unknown"}). If this mentions "staff", run the newest SQL update in Supabase.` });

  // Start them with the owner's menu and hours. They can change their own after joining.
  const [{ data: svcs }, { data: hrs }] = await Promise.all([
    db.from("services").select("name, price_cents, duration_min, rebook_weeks, sort").eq("staff_id", me.id).eq("active", true),
    db.from("working_hours").select("weekday, open_min, close_min").eq("staff_id", me.id),
  ]);
  if (svcs?.length) await db.from("services").insert(svcs.map((s) => ({ ...s, business_id: b.id, staff_id: st.id })));
  if (hrs?.length) await db.from("working_hours").insert(hrs.map((h) => ({ ...h, business_id: b.id, staff_id: st.id })));

  let note = "";
  try {
    const chairs = await syncChairs(b, team.length + 1);
    if (chairs && chairs > b.chairs) note = `Your plan now has ${chairs} chairs.`;
  } catch (e) {
    console.error("chair sync failed", e);
    note = `They're added, but the chair count on your plan didn't update. Stripe said: ${stripeReason(e)}`;
  }
  revalidatePath("/app", "layout");
  back({ added: st.id, ...(note ? { msg: note } : {}) });
}

async function teamMember(form: FormData) {
  const s = await requireOwner();
  const id = String(form.get("id") ?? "");
  const team = await loadTeam(s.supabase, s.business.id, { includeInactive: true });
  const st = team.find((t) => t.id === id);
  if (!st) back();
  return { ...s, st, team };
}

/** What a barber owes the shop: chair rent or commission. */
export async function savePayAction(form: FormData) {
  const { st } = await teamMember(form);
  const model = String(form.get("pay_model") ?? "none");
  const patch: Partial<Staff> = { pay_model: model === "rent" || model === "commission" ? model : "none" };
  if (patch.pay_model === "rent") {
    patch.rent_cents = Math.max(0, Math.min(10_000_00, dollarsToCents(String(form.get("rent") ?? "0"))));
    patch.rent_period = form.get("rent_period") === "month" ? "month" : "week";
  }
  if (patch.pay_model === "commission") patch.commission_pct = Math.max(0, Math.min(100, Math.round(Number(form.get("pct")) || 0)));
  await createAdminClient().from("staff").update(patch).eq("id", st.id);
  revalidatePath("/app", "layout");
  back({ msg: `Saved ${st.name}'s split.` });
}

export async function renameAction(form: FormData) {
  const { st } = await teamMember(form);
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (name.length < 2) back({ err: "Add a name." });
  await createAdminClient().from("staff").update({ name }).eq("id", st.id);
  revalidatePath("/app", "layout");
  back({ msg: "Saved." });
}

/** Takes a barber off the team (their past bookings stay) and drops their chair from the plan. */
export async function removeAction(form: FormData) {
  const { business: b, st, team } = await teamMember(form);
  if (st.role === "owner") back({ err: "The shop owner can't be removed." });
  const db = createAdminClient();
  await db.from("staff").update({ active: false, invite_token: null }).eq("id", st.id);
  let note = `${st.name} is off the team. Their past bookings stay in your records.`;
  try {
    await syncChairs(b, team.filter((t) => t.active && t.id !== st.id).length);
  } catch (e) {
    console.error("chair sync failed", e);
    note += ` The chair count on your plan didn't update. Stripe said: ${stripeReason(e)}`;
  }
  revalidatePath("/app", "layout");
  back({ msg: note });
}

export async function restoreAction(form: FormData) {
  const { business: b, st, team } = await teamMember(form);
  const count = team.filter((t) => t.active).length + 1;
  if (count > Math.max(2, b.chairs) && form.get("ok_chair") !== "1") back({ err: `Bringing ${st.name} back adds a chair to your plan. Tick the box to confirm.`, restore: st.id });
  const db = createAdminClient();
  await db.from("staff").update({ active: true, invite_token: st.user_id ? null : token() }).eq("id", st.id);
  try {
    await syncChairs(b, count);
  } catch (e) {
    console.error("chair sync failed", e);
  }
  revalidatePath("/app", "layout");
  back({ msg: `${st.name} is back on the team.` });
}

/** A fresh join link (the old one stops working). */
export async function newLinkAction(form: FormData) {
  const { st } = await teamMember(form);
  if (st.user_id) back();
  await createAdminClient().from("staff").update({ invite_token: token() }).eq("id", st.id);
  back({ added: st.id, msg: "New join link made. The old one no longer works." });
}

/** Who collects deposits: each barber's own Stripe, or the shop's. */
export async function paymentsModeAction(form: FormData) {
  const { business: b } = await requireOwner();
  const mode = form.get("mode") === "shop" ? "shop" : "staff";
  await createAdminClient().from("businesses").update({ payments_mode: mode }).eq("id", b.id);
  revalidatePath("/app", "layout");
  back({ msg: mode === "shop" ? "Deposits now go to the shop's Stripe account." : "Each team member now takes deposits on their own Stripe account." });
}

/** A barber accepts their join link while signed in. */
export async function acceptInviteAction(form: FormData) {
  const t = String(form.get("token") ?? "");
  const { user, business, me } = await getSession();
  if (!user) redirect(`/login?next=/join/${t}`);
  if (!/^[a-f0-9]{48}$/.test(t)) redirect(`/join/${t}`);
  const db = createAdminClient();
  const { data: st } = await db.from("staff").select("*").eq("invite_token", t).eq("active", true).maybeSingle();
  if (!st) redirect(`/join/${t}`);
  if (me || business) redirect(`/join/${t}?err=taken`);
  const { error } = await db
    .from("staff")
    .update({ user_id: user.id, joined_at: new Date().toISOString(), invite_token: null, email: st.email || user.email || "" })
    .eq("id", st.id)
    .eq("invite_token", t)
    .is("user_id", null);
  if (error) redirect(`/join/${t}?err=failed`);
  revalidatePath("/app", "layout");
  redirect("/app/setup?joined=1");
}
