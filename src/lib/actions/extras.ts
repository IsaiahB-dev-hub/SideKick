"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { myLinkPath, requireBusiness } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { dollarsToCents } from "@/lib/money";
import { MAX_ADDONS, MAX_PRODUCTS } from "@/lib/extras";
import { PHOTO_BUCKET } from "@/lib/photos";

const line = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const cents = (f: FormData, k: string) => Math.min(100000, Math.max(0, dollarsToCents(String(f.get(k) ?? "0")) || 0));
const SQL_MSG = "Run the page extras SQL update in Supabase first (supabase-update-18-page-extras.sql), then try again.";

function refresh(b: { handle: string }, me: { slug: string; role: "owner" | "barber" }, page: string) {
  revalidatePath(page);
  revalidatePath(`/${b.handle}`);
  revalidatePath(myLinkPath(b, me));
  revalidatePath(`/${b.handle}/${me.slug}`);
}

function done(page: string, error?: { message: string } | null, extra = "saved=1"): never {
  if (error) redirect(`${page}?err=${encodeURIComponent(/addons|products|schema cache|relation/i.test(error.message) ? SQL_MSG : `Couldn't save (${error.message.slice(0, 160)}).`)}`);
  redirect(`${page}?${extra}`);
}

/* ---------- Add-ons ---------- */
const ADDONS = "/app/setup/addons";

/** Adds or updates one add-on. Services left unticked means it's offered on every service. */
export async function saveAddonAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const db = createAdminClient();
  const id = String(form.get("id") ?? "");
  const name = line(form, "name", 60);
  if (!name) redirect(`${ADDONS}?err=${encodeURIComponent("Give the add-on a name.")}`);
  const minutes = Math.min(240, Math.max(0, Math.round(Number(form.get("extra_min")) || 0)));
  // Only this pro's own services.
  const { data: mine } = await db.from("services").select("id").eq("staff_id", me.id);
  const own = new Set((mine ?? []).map((s) => s.id as string));
  const serviceIds = form.getAll("svc").map(String).filter((s) => isId(s) && own.has(s));
  const row = { name, price_cents: cents(form, "price"), extra_min: minutes, service_ids: serviceIds.length === own.size ? [] : serviceIds };
  if (isId(id)) {
    const { error } = await db.from("addons").update(row).eq("id", id).eq("staff_id", me.id);
    refresh(b, me, ADDONS);
    done(ADDONS, error);
  }
  const { count } = await db.from("addons").select("id", { count: "exact", head: true }).eq("staff_id", me.id);
  if ((count ?? 0) >= MAX_ADDONS) redirect(`${ADDONS}?err=${encodeURIComponent(`You can have up to ${MAX_ADDONS} add-ons.`)}`);
  const { error } = await db.from("addons").insert({ ...row, business_id: b.id, staff_id: me.id, sort: count ?? 0 });
  refresh(b, me, ADDONS);
  done(ADDONS, error, "added=1");
}

export async function deleteAddonAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const { error } = await createAdminClient().from("addons").delete().eq("id", id).eq("staff_id", me.id);
  refresh(b, me, ADDONS);
  done(ADDONS, error);
}

/* ---------- Products ---------- */
const PRODUCTS = "/app/setup/products";

export async function saveProductAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const db = createAdminClient();
  const id = String(form.get("id") ?? "");
  const name = line(form, "name", 60);
  if (!name) redirect(`${PRODUCTS}?err=${encodeURIComponent("Give the product a name.")}`);
  const row = { name, price_cents: cents(form, "price"), description: line(form, "description", 160) };
  if (isId(id)) {
    const { error } = await db.from("products").update(row).eq("id", id).eq("staff_id", me.id);
    refresh(b, me, PRODUCTS);
    done(PRODUCTS, error);
  }
  const { count } = await db.from("products").select("id", { count: "exact", head: true }).eq("staff_id", me.id);
  if ((count ?? 0) >= MAX_PRODUCTS) redirect(`${PRODUCTS}?err=${encodeURIComponent(`You can have up to ${MAX_PRODUCTS} products.`)}`);
  const { error } = await db.from("products").insert({ ...row, business_id: b.id, staff_id: me.id, sort: count ?? 0 });
  refresh(b, me, PRODUCTS);
  done(PRODUCTS, error, "added=1");
}

export async function deleteProductAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const id = String(form.get("id") ?? "");
  const db = createAdminClient();
  const { data, error } = await db.from("products").delete().eq("id", id).eq("staff_id", me.id).select("photo_path").maybeSingle();
  if (data?.photo_path) await db.storage.from(PHOTO_BUCKET).remove([data.photo_path]);
  refresh(b, me, PRODUCTS);
  done(PRODUCTS, error);
}

/** Moves a product or add-on up or down the list. */
export async function moveExtraAction(form: FormData) {
  const { business: b, me } = await requireBusiness();
  const table = form.get("table") === "products" ? "products" : "addons";
  const page = table === "products" ? PRODUCTS : ADDONS;
  const id = String(form.get("id") ?? "");
  const dir = form.get("dir") === "up" ? -1 : 1;
  const db = createAdminClient();
  const { data } = await db.from(table).select("id").eq("staff_id", me.id).order("sort").order("created_at");
  const ids = (data ?? []).map((r) => r.id as string);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i >= 0 && j >= 0 && j < ids.length) {
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await Promise.all(ids.map((x, n) => db.from(table).update({ sort: n }).eq("id", x).eq("staff_id", me.id)));
  }
  refresh(b, me, page);
  redirect(page);
}
