"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACCENTS, SITE_SECTIONS, STYLE_PRESETS, cleanFacebook, cleanSocial, cleanWebsite } from "@/lib/page-style";

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").replace(/\r/g, "").trim().slice(0, max);
const line = (form: FormData, key: string, max: number) => text(form, key, max).replace(/\s+/g, " ");

/** Saves how your booking page looks, plus each service's short description and category. */
export async function saveLookAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const db = createAdminClient();

  const layoutIn = String(form.get("layout") ?? "");
  const layout = layoutIn === "lookbook" || layoutIn === "website" ? layoutIn : "signature";
  const themeIn = String(form.get("theme") ?? "");
  const theme = themeIn === "light" || themeIn === "dark" ? themeIn : "auto";
  const accentIn = String(form.get("accent") ?? "");
  const accent = ACCENTS.some((a) => a.key === accentIn) ? accentIn : "brand";
  const igIn = text(form, "instagram", 120), ttIn = text(form, "tiktok", 120), webIn = text(form, "website", 300);
  const instagram = cleanSocial(igIn), tiktok = cleanSocial(ttIn), website = cleanWebsite(webIn);
  const fbIn = text(form, "facebook", 200);
  const facebook = cleanFacebook(fbIn);
  const bad = [igIn && !instagram && "Instagram", fbIn && !facebook && "Facebook", ttIn && !tiktok && "TikTok", webIn && !website && "website"].filter(Boolean);
  const fontIn = String(form.get("site_font") ?? "");
  const btnIn = String(form.get("site_button") ?? "");
  // Website layout settings. Saved separately so the rest still saves before the page extras SQL update.
  const site = {
    site_name: line(form, "site_name", 30),
    site_sub: line(form, "site_sub", 40),
    site_font: fontIn === "serif" || fontIn === "bold" ? fontIn : "thin",
    site_button: btnIn === "solid" || btnIn === "pill" ? btnIn : "outline",
    site_hidden: SITE_SECTIONS.map((x) => x.key).filter((k) => form.get(`show_${k}`) !== "1"),
    facebook,
  };
  const goodToKnow = text(form, "good_to_know", 2000)
    .split("\n").map((l) => l.trim().slice(0, 160)).filter(Boolean).slice(0, 6).join("\n");

  const { error } = await db.from("staff").update({
    page_layout: layout,
    page_theme: theme,
    page_accent: accent,
    tagline: line(form, "tagline", 80),
    bio: text(form, "bio", 600),
    location_note: line(form, "location_note", 80),
    instagram,
    tiktok,
    website,
    good_to_know: goodToKnow,
  }).eq("id", me.id);
  const siteErr = error ? null : (await db.from("staff").update(site).eq("id", me.id)).error;
  const needs18 = "Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql), then save again.";
  const siteNote = siteErr ? `Saved, except the Website layout settings and Facebook. ${needs18}` : "";
  if (error) {
    const msg = layout === "website" && /check constraint|page_layout_check/i.test(error.message)
      ? `The Website layout needs a database update. ${needs18}`
      : /page_layout|tagline|schema cache|column/i.test(error.message)
      ? "Run the booking page SQL update in Supabase first (supabase-update-14-booking-page.sql), then save again."
      : `Couldn't save (${error.message.slice(0, 160)}).`;
    redirect(`/app/setup/look?err=${encodeURIComponent(msg)}`);
  }

  // Service descriptions and categories. Only your own services.
  const ids = form.getAll("svc").map(String).filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 100);
  for (const id of ids) {
    await db.from("services")
      .update({ description: line(form, `desc_${id}`, 160), category: line(form, `cat_${id}`, 40) })
      .eq("id", id).eq("staff_id", me.id);
  }

  revalidatePath("/app/setup/look");
  revalidatePath(`/${b.handle}`);
  revalidatePath(myLinkPath(b, me));
  revalidatePath(`/${b.handle}/${me.slug}`);
  const note = siteNote
    ? `&err=${encodeURIComponent(siteNote)}`
    : bad.length ? `&err=${encodeURIComponent(`Saved, but that ${bad.join(" and ")} link didn't look right, so it was left off.`)}` : "";
  redirect(`/app/setup/look?saved=1${note}`);
}

/** One tap: applies a style preset (layout, colors, and the Website lettering and buttons) and saves it. */
export async function savePresetAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const p = STYLE_PRESETS.find((x) => x.key === String(form.get("preset") ?? ""));
  if (!p) redirect("/app/setup/look");
  const db = createAdminClient();
  const { error } = await db.from("staff").update({ page_layout: p.layout, page_theme: p.theme, page_accent: p.accent }).eq("id", me.id);
  if (error) {
    const msg = p.layout === "website" && /check constraint|page_layout_check/i.test(error.message)
      ? "The Website styles need a database update. Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql)."
      : `Couldn't save (${error.message.slice(0, 160)}).`;
    redirect(`/app/setup/look?err=${encodeURIComponent(msg)}`);
  }
  // Lettering and buttons only exist after update 18; the style above still applies without them.
  if (p.layout === "website") await db.from("staff").update({ site_font: p.font, site_button: p.button }).eq("id", me.id);
  revalidatePath("/app/setup/look");
  revalidatePath(`/${b.handle}`);
  revalidatePath(myLinkPath(b, me));
  revalidatePath(`/${b.handle}/${me.slug}`);
  redirect(`/app/setup/look?style=${p.key}`);
}
