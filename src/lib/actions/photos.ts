"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_PHOTO_BYTES, MAX_PHOTOS, PHOTO_BUCKET } from "@/lib/photos";

export type PhotoResult = { error?: string; ok?: boolean };

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function friendly(msg: string) {
  if (/bucket not found/i.test(msg)) return "Photo storage isn't set up yet. Run the photos SQL update in Supabase first.";
  if (/relation .*photos|avatar_path|schema cache/i.test(msg)) return "Photos aren't set up yet. Run the photos SQL update in Supabase first.";
  return `Couldn't save the photo (${msg.slice(0, 200)}).`;
}

function refresh(handle: string) {
  revalidatePath("/app/photos");
  revalidatePath("/app/setup");
  revalidatePath(`/${handle}`);
}

/** Uploads a profile photo (kind=avatar) or a gallery photo (kind=gallery). The browser shrinks it first. */
export async function uploadPhotoAction(form: FormData): Promise<PhotoResult> {
  const { business: b } = await requireBusiness();
  const file = form.get("file");
  const kind = form.get("kind") === "avatar" ? "avatar" : "gallery";
  if (!(file instanceof Blob) || file.size === 0) return { error: "Pick a photo first." };
  const ext = TYPES[file.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP photo." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "That photo is too big. Try a smaller one." };

  const db = createAdminClient();
  if (kind === "gallery") {
    const { count } = await db.from("photos").select("id", { count: "exact", head: true }).eq("business_id", b.id);
    if ((count ?? 0) >= MAX_PHOTOS) return { error: `You can have up to ${MAX_PHOTOS} photos. Delete one to add another.` };
  }

  const path = `${b.id}/${kind}-${randomUUID()}.${ext}`;
  const { error: upErr } = await db.storage.from(PHOTO_BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (upErr) return { error: friendly(upErr.message) };

  if (kind === "avatar") {
    const { error } = await db.from("businesses").update({ avatar_path: path }).eq("id", b.id);
    if (error) {
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      return { error: friendly(error.message) };
    }
    if (b.avatar_path) await db.storage.from(PHOTO_BUCKET).remove([b.avatar_path]);
  } else {
    const caption = String(form.get("caption") ?? "").trim().slice(0, 140);
    const { error } = await db.from("photos").insert({ business_id: b.id, path, caption, sort: Math.floor(Date.now() / 1000) * -1 });
    if (error) {
      await db.storage.from(PHOTO_BUCKET).remove([path]);
      return { error: friendly(error.message) };
    }
  }
  refresh(b.handle);
  return { ok: true };
}

/** Saves a gallery photo's caption and "Book this look" service. */
export async function updatePhotoAction(form: FormData) {
  const { supabase, business: b } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const caption = String(form.get("caption") ?? "").trim().slice(0, 140);
  const service = String(form.get("service") ?? "");
  await supabase.from("photos").update({ caption, service_id: service || null }).eq("id", id).eq("business_id", b.id);
  refresh(b.handle);
}

export async function deletePhotoAction(form: FormData) {
  const { business: b } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const db = createAdminClient();
  const { data } = await db.from("photos").delete().eq("id", id).eq("business_id", b.id).select("path").maybeSingle();
  if (data?.path) await db.storage.from(PHOTO_BUCKET).remove([data.path]);
  refresh(b.handle);
}

export async function removeAvatarAction() {
  const { business: b } = await requireBusiness();
  if (!b.avatar_path) return;
  const db = createAdminClient();
  await db.from("businesses").update({ avatar_path: null }).eq("id", b.id);
  await db.storage.from(PHOTO_BUCKET).remove([b.avatar_path]);
  refresh(b.handle);
}
