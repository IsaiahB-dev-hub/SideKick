"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadByToken } from "@/lib/booking";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { HIDE_REASONS, canReview, reviewAuthor, type HideReason } from "@/lib/extras";

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);

/** A client reviews a finished visit, from the link in their booking. One review per visit. */
export async function submitReviewAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const page = `/b/${token}/review`;
  const fail = (msg: string): never => redirect(`${page}?err=${encodeURIComponent(msg)}`);
  // Hidden box real people never fill in.
  if (clean(form.get("company"), 100)) fail("Couldn't post that. Try again.");
  const rating = Number(form.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail("Tap the stars to pick a rating.");
  const body = clean(form.get("body"), 1000);
  const r = await loadByToken(token);
  if (!r) redirect("/");
  const { appt, pb } = r;
  if (!canReview(appt)) fail("This visit can't be reviewed.");
  if (pb.staff.show_reviews === false) fail("Reviews are turned off for this page.");
  const { error } = await createAdminClient().from("reviews").insert({
    business_id: appt.business_id,
    staff_id: appt.staff_id,
    appointment_id: appt.id,
    rating,
    body,
    author: reviewAuthor(appt.clients?.name ?? ""),
    service_name: String(appt.service_name ?? "").slice(0, 200),
    visited_at: appt.starts_at,
  });
  if (error) fail(error.code === "23505" ? "You already reviewed this visit." : "Couldn't post your review. Try again in a minute.");
  revalidatePath(`/${pb.business.handle}`);
  revalidatePath(`/${pb.business.handle}/${pb.staff.slug}`);
  redirect(`${page}?thanks=1`);
}

async function myReview(id: string) {
  const s = await requireBusiness();
  const db = createAdminClient();
  const { data } = await db.from("reviews").select("id").eq("id", id).eq("staff_id", s.me.id).maybeSingle();
  return { ...s, db, ok: !!data };
}

function refresh(b: { handle: string }, me: { slug: string; role: "owner" | "barber" }) {
  revalidatePath("/app/reviews");
  revalidatePath(`/${b.handle}`);
  revalidatePath(myLinkPath(b, me));
  revalidatePath(`/${b.handle}/${me.slug}`);
}

/** The pro replies to a review (or clears the reply). The reply shows under it on the page. */
export async function replyReviewAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  const { db, ok, business, me } = await myReview(id);
  if (!ok) redirect("/app/reviews");
  const reply = clean(form.get("reply"), 600);
  await db.from("reviews").update({ reply, reply_at: reply ? new Date().toISOString() : null }).eq("id", id);
  refresh(business, me);
  redirect("/app/reviews?saved=1");
}

/** Hides a review, only for one of the listed reasons. Or shows it again. */
export async function hideReviewAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  const { db, ok, business, me } = await myReview(id);
  if (!ok) redirect("/app/reviews");
  const reason = String(form.get("reason") ?? "");
  if (reason === "show") {
    await db.from("reviews").update({ hidden_reason: null, hidden_at: null }).eq("id", id);
  } else if (HIDE_REASONS.some((h) => h.value === reason)) {
    await db.from("reviews").update({ hidden_reason: reason as HideReason, hidden_at: new Date().toISOString() }).eq("id", id);
  } else {
    redirect(`/app/reviews?err=${encodeURIComponent("Pick a reason to hide it.")}`);
  }
  refresh(business, me);
  redirect("/app/reviews?saved=1");
}

/** Shows or hides the whole reviews section on your page (all or nothing). */
export async function showReviewsAction(form: FormData) {
  const { business, me } = await requireBusiness();
  const on = form.get("on") === "1";
  const { error } = await createAdminClient().from("staff").update({ show_reviews: on }).eq("id", me.id);
  if (error) redirect(`/app/reviews?err=${encodeURIComponent("Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql).")}`);
  refresh(business, me);
  redirect("/app/reviews?saved=1");
}
