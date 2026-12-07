"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { ACCENTS, cleanSocial, cleanWebsite } from "@/lib/page-style";

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").replace(/\r/g, "").trim().slice(0, max);
const line = (form: FormData, key: string, max: number) => text(form, key, max).replace(/\s+/g, " ");

/** Saves how your booking page looks, plus each service's short description and category. */
export async function saveLookAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const db = createAdminClient();

  const layout = form.get("layout") === "lookbook" ? "lookbook" : "signature";
  const themeIn = String(form.get("theme") ?? "");
  const theme = themeIn === "light" || themeIn === "dark" ? themeIn : "auto";
  const accentIn = String(form.get("accent") ?? "");
  const accent = ACCENTS.some((a) => a.key === accentIn) ? accentIn : "brand";
  const igIn = text(form, "instagram", 120), ttIn = text(form, "tiktok", 120), webIn = text(form, "website", 300);
  const instagram = cleanSocial(igIn), tiktok = cleanSocial(ttIn), website = cleanWebsite(webIn);
  const bad = [igIn && !instagram && "Instagram", ttIn && !tiktok && "TikTok", webIn && !website && "website"].filter(Boolean);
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
  if (error) {
    const msg = /page_layout|tagline|schema cache|column/i.test(error.message)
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
  const note = bad.length ? `&err=${encodeURIComponent(`Saved, but that ${bad.join(" and ")} link didn't look right, so it was left off.`)}` : "";
  redirect(`/app/setup/look?saved=1${note}`);
}
