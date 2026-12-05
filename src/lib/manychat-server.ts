import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookingPath, loadPublicBusiness, loadPublicShop, nextOpenings, type PublicBusiness } from "@/lib/booking";
import { siteUrl } from "@/lib/env";
import { photoUrl } from "@/lib/photos";
import { isAdminEmail } from "@/lib/admin-stats";
import { planHasDms, type ChairInfo, type ReplyData } from "@/lib/manychat";
import type { Business, Staff } from "@/lib/types";

export type Connection = {
  staff_id: string;
  business_id: string;
  api_key: string;
  mc_token: string;
  mc_page_name: string;
  booked_tag: string;
  created_at: string;
  last_used_at: string | null;
};

const MC_API = "https://api.manychat.com";

export async function connectionByKey(key: string, db: SupabaseClient = createAdminClient()) {
  const { data } = await db.from("manychat_connections").select("*").eq("api_key", key).maybeSingle();
  return (data as Connection | null) ?? null;
}

export async function connectionForStaff(staffId: string, db: SupabaseClient = createAdminClient()) {
  const { data, error } = await db.from("manychat_connections").select("*").eq("staff_id", staffId).maybeSingle();
  if (error) return { conn: null, missing: /manychat_connections|schema cache/i.test(error.message) };
  return { conn: (data as Connection | null) ?? null, missing: false };
}

/** DM booking is on Pro, Shop and Elite. SideKick admins can also use it, for testing and setups. */
export async function dmsAllowed(b: Pick<Business, "plan" | "owner_id">, db: SupabaseClient = createAdminClient()) {
  if (planHasDms(b.plan)) return true;
  if (!process.env.ADMIN_EMAILS) return false;
  const { data } = await db.auth.admin.getUserById(b.owner_id);
  return isAdminEmail(data?.user?.email, process.env.ADMIN_EMAILS);
}

function chairImage(pb: PublicBusiness) {
  const own = pb.staff.avatar_path ?? (pb.staff.role === "owner" ? pb.business.avatar_path : null);
  const pic = pb.photos?.[0]?.path ?? own;
  return pic ? photoUrl(pic) : null;
}

async function chairInfo(pb: PublicBusiness, db: SupabaseClient, now: Date): Promise<{ chair: ChairInfo; today: string }> {
  const n = await nextOpenings(pb, { db, now });
  const site = siteUrl();
  return {
    today: n.today,
    chair: {
      name: pb.staff.name,
      url: `${site}${bookingPath(pb)}`,
      imageUrl: chairImage(pb),
      services: pb.services.map((s) => ({ id: s.id, name: s.name, priceCents: s.price_cents, durationMin: s.duration_min, next: n.next.get(s.id) ?? null })),
      hours: pb.hours,
      soon: n.soon,
    },
  };
}

/**
 * What a DM reply needs. The shop owner's key answers for the whole team when there's more
 * than one person; a team member's key answers just for them.
 */
export async function replyData(conn: Connection, db: SupabaseClient = createAdminClient(), now = new Date()): Promise<{ data: ReplyData; business: Business } | null> {
  const { data: staff } = await db.from("staff").select("slug, role, active, business_id").eq("id", conn.staff_id).maybeSingle();
  const { data: biz } = await db.from("businesses").select("handle").eq("id", conn.business_id).maybeSingle();
  if (!staff || !biz || !staff.active) return null;
  const shop = await loadPublicShop(biz.handle, db);
  if (!shop) return null;
  const site = siteUrl();
  const wholeShop = staff.role === "owner" && shop.team.length > 1;
  const people = wholeShop ? shop.team : shop.team.filter((t: Staff) => t.slug === staff.slug);
  const pbs = (await Promise.all(people.map((t) => loadPublicBusiness(biz.handle, t.role === "owner" ? null : t.slug, db)))).filter(Boolean) as PublicBusiness[];
  if (!pbs.length) return null;
  const infos = await Promise.all(pbs.map((pb) => chairInfo(pb, db, now)));
  return {
    business: shop.business,
    data: {
      businessName: shop.business.business_name,
      today: infos[0].today,
      chairs: infos.map((i) => i.chair),
      shopUrl: wholeShop ? `${site}/${shop.business.handle}` : infos[0].chair.url,
    },
  };
}

async function mcFetch(token: string, path: string, body?: unknown) {
  const res = await fetch(`${MC_API}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  const json = (await res.json().catch(() => null)) as { status?: string; data?: Record<string, unknown>; message?: string } | null;
  return { ok: res.ok && json?.status === "success", json };
}

/** Checks a ManyChat API key and returns the account's name. */
export async function checkManyChatToken(token: string) {
  try {
    const r = await mcFetch(token, "/fb/page/getInfo");
    if (!r.ok) return { ok: false as const, error: r.json?.message || "ManyChat didn't accept that API key." };
    return { ok: true as const, name: String(r.json?.data?.name ?? "") };
  } catch {
    return { ok: false as const, error: "Couldn't reach ManyChat. Try again in a minute." };
  }
}

/**
 * After a DM booking is confirmed: tag the contact in the pro's ManyChat, so their own
 * automations (thank-you, review ask, stop follow-ups) can run. Best effort, never throws.
 */
export async function tagBookedInManyChat(appt: { staff_id: string; manychat_subscriber_id?: string | null }) {
  if (!appt.manychat_subscriber_id) return;
  try {
    const { conn } = await connectionForStaff(appt.staff_id);
    if (!conn?.mc_token) return;
    // The id goes in as a bare number, written by hand so long ids keep every digit.
    const id = appt.manychat_subscriber_id.replace(/\D/g, "");
    const body = `{"subscriber_id":${id},"tag_name":${JSON.stringify(conn.booked_tag)}}`;
    const r = await mcFetch(conn.mc_token, "/fb/subscriber/addTagByName", body);
    if (!r.ok) console.error("manychat tag failed", r.json?.message);
  } catch (e) {
    console.error("manychat tag failed", e);
  }
}
