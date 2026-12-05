import { supabaseUrl } from "@/lib/env";

export const PHOTO_BUCKET = "photos";
export const MAX_PHOTOS = 24;
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export type Photo = { id: string; business_id: string; staff_id: string; path: string; caption: string; service_id: string | null; sort: number };

/** Public address of a stored photo. */
export function photoUrl(path: string) {
  return `${supabaseUrl}/storage/v1/object/public/${PHOTO_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}
