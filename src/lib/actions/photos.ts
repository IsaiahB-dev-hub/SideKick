"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { myLinkPath, requireBusiness } from "@/lib/data";
import type { Business, Staff } from "@/lib/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_BUCKET } from "@/lib/photos";

export type PhotoResult = { error?: string; ok?: boolean };

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function friendly(msg: string) {
  if (/bucket not found/i.test(msg)) return "Photo storage isn't set up yet. Run the photos SQL update in Supabase first.";
  if (/relation .*photos|avatar_path|schema cache/i.test(msg)) return "Photos aren't set up yet. Run the photos SQL update in Supabase first.";
  return `Couldn't save the photo (${msg.slice(0, 200)}).`;
}

function refresh(b: Business, me: Staff) {
  revalidatePath("/app/photos");
  revalidatePath("/app/setup/look");
  revalidatePath("/app/setup");
  revalidatePath(`/${b.handle}`);
  revalidatePath(myLinkPath(b, me));
  revalidatePath(`/${b.handle}/${me.slug}`);
}

/** Your current profile photo. The owner's is also the shop's picture. */
function currentAvatar(b: Business, me: Staff) {
  return me.avatar_path ?? (me.role === "owner" ? b.avatar_path ?? null : null);
}

async function setAvatar(b: Business, me: Staff, path: string | null) {
  const db = createAdminClient();
  const { error } = await db.from("staff").update({ avatar_path: path }).eq("id", me.id);
  if (error) return error;
  if (me.role === "owner") return (await db.from("businesses").update({ avatar_path: path }).eq("id", b.id)).error;
  return null;
}

/** Uploads a profile photo (kind=avatar) or a gallery photo (kind=gallery). The browser shrinks it first. */
export async function uploadPhotoAction(form: FormData): Promise<PhotoResult> {
  const { business: b, me } = await requireBusiness();
  const file = form.get("file");
  const k = form.get("kind");
  const kind = k === "avatar" ? "avatar" : k === "cover" ? "cover" : k === "product" ? "product" : "gallery";
  if (!(file instanceof Blob) || file.size === 0) return { error: "Pick a photo first." };
  const ext = TYPES[file.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP photo." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "That photo is too big. Try a smaller one." };

  const db = createAdminClient();
  if (kind === "gallery") {
    const { count } = await db.from("photos").select("id", { count: "exact", head: true }).eq("staff_id", me.id);
    if ((count ?? 0) >= MAX_PHOTOS) return { error: `You can have up to ${MAX_PHOTOS} photos. Delete one to add another.` };
  }

  const path = `${b.id}/${kind}-${randomUUID()}.${ext}`;
  const { error: upErr } = await db.storage.from(PHOTO_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (upErr) return { error: friendly(upErr.message) };

  if (kind === "product") {
    // A product's picture: replaces the old one.
    const target = String(form.get("target") ?? "");
    const { data: prod } = await db.from("products").select("id, photo_path").eq("id", target).eq("staff_id", me.id).maybeSingle();
    const { error } = prod ? await db.from("products").update({ photo_path: path }).eq("id", prod.id) : { error: { message: "That product is gone." } };
    if (error) {
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      return { error: friendly(error.message) };
    }
    if (prod?.photo_path) await db.storage.from(PHOTO_BUCKET).remove([prod.photo_path]);
    revalidatePath("/app/setup/products");
  } else if (kind === "cover") {
    const { error } = await db.from("staff").update({ cover_path: path }).eq("id", me.id);
    if (error) {
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      return { error: /cover_path|schema cache/i.test(error.message) ? "Cover photos aren't set up yet. Run the booking page SQL update in Supabase first." : friendly(error.message) };
    }
    if (me.cover_path) await db.storage.from(PHOTO_BUCKET).remove([me.cover_path]);
  } else if (kind === "avatar") {
    const old = currentAvatar(b, me);
    const error = await setAvatar(b, me, path);
    if (error) {
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      return { error: friendly(error.message) };
    }
    if (old) await db.storage.from(PHOTO_BUCKET).remove([old]);
  } else {
    const caption = String(form.get("caption") ?? "").trim().slice(0, 140);
    const { error } = await db.from("photos").insert({ business_id: b.id, staff_id: me.id, path, caption, sort: Math.floor(Date.now() / 1000) * -1 });
    if (error) {
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      return { error: friendly(error.message) };
    }
  }
  refresh(b, me);
  return { ok: true };
}

/** Saves a gallery photo's caption and "Book this look" service. */
export async function updatePhotoAction(form: FormData) {
  const { supabase, business: b, me } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const caption = String(form.get("caption") ?? "").trim().slice(0, 140);
  const service = String(form.get("service") ?? "");
  await supabase.from("photos").update({ caption, service_id: service || null }).eq("id", id).eq("staff_id", me.id);
  refresh(b, me);
}

export async function deletePhotoAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const db = createAdminClient();
  const { data } = await db.from("photos").delete().eq("id", id).eq("staff_id", me.id).select("path").maybeSingle();
  if (data?.path) await db.storage.from(PHOTO_BUCKET).remove([data.path]);
  refresh(b, me);
}

export async function removeAvatarAction() {
  const { business: b, me } = await requireBusiness();
  const old = currentAvatar(b, me);
  if (!old) return;
  await setAvatar(b, me, null);
  await createAdminClient().storage.from(PHOTO_BUCKET).remove([old]);
  refresh(b, me);
}

export async function removeCoverAction() {
  const { business: b, me } = await requireBusiness();
  if (!me.cover_path) return;
  await createAdminClient().from("staff").update({ cover_path: null }).eq("id", me.id);
  await createAdminClient().storage.from(PHOTO_BUCKET).remove([me.cover_path]);
  refresh(b, me);
}
