"use server";

import { redirect } from "next/navigation";
import { bookOnline, cancelByToken, rescheduleByToken } from "@/lib/booking";
import { isDay } from "@/lib/time";
import { parseIds } from "@/lib/extras";

function str(f: FormData, k: string, max = 200) {
  return String(f.get(k) ?? "").trim().slice(0, max);
}

export async function bookAction(form: FormData) {
  const handle = str(form, "handle", 40);
  const slug = str(form, "slug", 40);
  const page = slug ? `/${handle}/${slug}` : `/${handle}`;
  const serviceId = str(form, "service", 40);
  const day = str(form, "day", 10);
  const minutes = Number(form.get("time"));
  const name = str(form, "name", 80);
  const phone = str(form, "phone", 30);
  const email = str(form, "email", 120);
  const note = str(form, "note", 500);
  // Bookings that started in an Instagram or Facebook DM (ManyChat links).
  const src = str(form, "src", 4);
  const source = src === "ig" ? "instagram" : src === "fb" ? "facebook" : "online";
  const mc = str(form, "mc", 30);
  const manychatId = source !== "online" && /^\d{1,30}$/.test(mc) ? mc : null;
  const addonIds = parseIds(str(form, "add", 400));
  const productIds = parseIds(form.getAll("product").map(String));
  function back(err: string, step?: "time"): never {
    const p = new URLSearchParams({ service: serviceId, day });
    if (addonIds.length) p.set("add", addonIds.join(","));
    if (step !== "time") p.set("time", String(minutes));
    p.set("err", err);
    for (const k of ["name", "phone", "email", "note"] as const) if (str(form, k)) p.set(k, str(form, k));
    if (source !== "online") p.set("src", src);
    if (manychatId) p.set("mc", manychatId);
    redirect(`${page}?${p}`);
  }
  // A hidden box real people never see or fill in. Bots that fill every box get stopped here.
  if (str(form, "company")) back("Couldn't book that. Try again.");
  if (!isDay(day) || !Number.isInteger(minutes)) back("Pick a time first.", "time");
  if (name.length < 2) back("Add your name.");
  if (phone.replace(/\D/g, "").length < 10) back("Add a mobile number with area code.");
  if (email && !/^\S+@\S+\.\S+$/.test(email)) back("That email doesn't look right.");

  const smsOptIn = form.get("sms_ok") === "1";
  const r = await bookOnline({ handle, slug: slug || null, serviceId, day, minutes, name, phone, email, note, source, manychatId, smsOptIn, addonIds, productIds });
  if (!r.ok) back(r.error, r.taken ? "time" : undefined);
  else redirect(r.checkoutUrl ?? `/b/${r.token}?new=1`);
}

export async function cancelAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const r = await cancelByToken(token);
  const done = r.refunded ? "cancelled=refunded" : r.depositKept ? "cancelled=kept" : "cancelled=1";
  redirect(`/b/${token}?${r.ok ? done : "err=" + encodeURIComponent(r.error ?? "")}`);
}

export async function rescheduleAction(form: FormData) {
  const token = String(form.get("token") ?? "");
  const day = String(form.get("day") ?? "");
  const minutes = Number(form.get("time"));
  const r = isDay(day) && Number.isInteger(minutes) ? await rescheduleByToken(token, day, minutes) : { ok: false, error: "Pick a time first." };
  redirect(`/b/${token}?${r.ok ? "moved=1" : "err=" + encodeURIComponent(r.error ?? "")}`);
}
